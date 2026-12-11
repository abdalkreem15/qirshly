import { getLocalDateString } from './date.js';

export type RecurrenceFrequency = 'weekly' | 'monthly' | 'yearly';
export type ForecastTransactionType = 'income' | 'expense';

export const FORECAST_HORIZONS = [30, 90, 365] as const;
export type ForecastHorizon = (typeof FORECAST_HORIZONS)[number];

export const isForecastHorizon = (value: number): value is ForecastHorizon =>
	(FORECAST_HORIZONS as readonly number[]).includes(value);

export interface RecurringRuleLike {
	id: string;
	title: string;
	amount: number;
	type: ForecastTransactionType;
	category: string;
	frequency: RecurrenceFrequency;
	startDate: string;
	nextDate: string;
	occurrencesMade: number;
	endDate: string | null;
	isActive: boolean;
}

export interface ForecastOccurrence {
	ruleId: string;
	title: string;
	amount: number;
	type: ForecastTransactionType;
	category: string;
	date: string;
	frequency: RecurrenceFrequency;
}

export interface ForecastMonth {
	key: string;
	income: number;
	expense: number;
	occurrences: ForecastOccurrence[];
}

export interface CashFlowForecast {
	horizonDays: number;
	startDate: string;
	endDate: string;
	occurrences: ForecastOccurrence[];
	months: ForecastMonth[];
	summary: {
		income: number;
		expense: number;
		net: number;
		count: number;
	};
}

// Guards against pathological data (for example, a weekly schedule with a
// next date decades in the past) while remaining far above any real horizon.
const MAX_OCCURRENCES_SCAN = 10_000;

/**
 * Returns the date of the nth occurrence after the start date. Monthly and
 * yearly schedules stay anchored to the original day of the month, falling
 * back to the last day of shorter months (for example, Jan 31 -> Feb 28).
 */
export const getNextOccurrenceDate = (
	startDate: string,
	frequency: RecurrenceFrequency,
	occurrenceNumber: number
): string => {
	const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
	let year = startYear;
	let month = startMonth - 1;
	let day = startDay;

	if (frequency === 'weekly') {
		const date = new Date(`${startDate}T00:00:00.000Z`);
		date.setUTCDate(date.getUTCDate() + occurrenceNumber * 7);
		return date.toISOString().slice(0, 10);
	}

	if (frequency === 'monthly') {
		const monthIndex = month + occurrenceNumber;
		year += Math.floor(monthIndex / 12);
		month = monthIndex % 12;
	} else {
		year += occurrenceNumber;
	}

	const finalDate = new Date(0);
	finalDate.setUTCHours(0, 0, 0, 0);
	finalDate.setUTCFullYear(year, month + 1, 0);
	const finalDayOfMonth = finalDate.getUTCDate();
	day = Math.min(day, finalDayOfMonth);
	return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

export const addDaysToDateString = (date: string, days: number): string => {
	const next = new Date(`${date}T00:00:00.000Z`);
	next.setUTCDate(next.getUTCDate() + days);
	return next.toISOString().slice(0, 10);
};

const roundMoney = (value: number): number => Math.round(value * 100) / 100;

/**
 * Projects upcoming occurrences from active recurring schedules within the
 * selected horizon. Past occurrences are skipped because due transactions are
 * still confirmed separately on the Recurring page.
 */
export function buildCashFlowForecast(
	rules: RecurringRuleLike[],
	{ horizonDays = 30, today = getLocalDateString() }: { horizonDays?: number; today?: string } = {}
): CashFlowForecast {
	const endDate = addDaysToDateString(today, horizonDays);
	const occurrences: ForecastOccurrence[] = [];

	for (const rule of rules) {
		if (!rule.isActive) continue;

		let date = rule.nextDate;
		let occurrenceNumber = rule.occurrencesMade;
		let scanned = 0;

		// Advance past already-due occurrences; those are confirmed separately.
		while (date < today && scanned < MAX_OCCURRENCES_SCAN) {
			if (rule.endDate !== null && date > rule.endDate) break;
			occurrenceNumber += 1;
			date = getNextOccurrenceDate(rule.startDate, rule.frequency, occurrenceNumber);
			scanned += 1;
		}

		if (date < today) continue;

		while (date <= endDate && scanned < MAX_OCCURRENCES_SCAN) {
			if (rule.endDate !== null && date > rule.endDate) break;

			occurrences.push({
				ruleId: rule.id,
				title: rule.title,
				amount: rule.amount,
				type: rule.type,
				category: rule.category,
				date,
				frequency: rule.frequency
			});

			occurrenceNumber += 1;
			date = getNextOccurrenceDate(rule.startDate, rule.frequency, occurrenceNumber);
			scanned += 1;
		}
	}

	occurrences.sort(
		(a, b) =>
			a.date.localeCompare(b.date) || a.title.localeCompare(b.title) || a.type.localeCompare(b.type)
	);

	const monthsByKey = new Map<string, ForecastMonth>();
	for (const occurrence of occurrences) {
		const key = occurrence.date.slice(0, 7);
		let month = monthsByKey.get(key);

		if (!month) {
			month = { key, income: 0, expense: 0, occurrences: [] };
			monthsByKey.set(key, month);
		}

		month.occurrences.push(occurrence);
		if (occurrence.type === 'income') month.income += occurrence.amount;
		else month.expense += occurrence.amount;
	}

	const months = Array.from(monthsByKey.values()).sort((a, b) => a.key.localeCompare(b.key));
	for (const month of months) {
		month.income = roundMoney(month.income);
		month.expense = roundMoney(month.expense);
	}

	const income = roundMoney(months.reduce((sum, month) => sum + month.income, 0));
	const expense = roundMoney(months.reduce((sum, month) => sum + month.expense, 0));

	return {
		horizonDays,
		startDate: today,
		endDate,
		occurrences,
		months,
		summary: {
			income,
			expense,
			net: roundMoney(income - expense),
			count: occurrences.length
		}
	};
}
