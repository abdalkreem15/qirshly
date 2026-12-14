import { redirect, type ServerLoad } from '@sveltejs/kit';
import { and, desc, eq, gte, lt } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { transactions, type Transaction } from '#lib/server/db/schema.js';
import { ensureBaseIncomePosted } from '#lib/server/base-income.js';
import { getDateStringInTimeZone, normalizeTimeZone } from '#lib/date.js';
import { MAX_CATEGORY_LENGTH, MAX_TRANSACTION_TITLE_LENGTH } from '#lib/server/input-validation.js';

type ReportPeriod = 'week' | 'month' | 'year';
type CalendarReportPeriod = Exclude<ReportPeriod, 'week'>;

interface CategoryTotal {
	category: string;
	amount: number;
}

interface TrendPoint {
	key: string;
	income: number;
	expense: number;
}

const pad = (value: number) => String(value).padStart(2, '0');

const getCurrentMonth = (today: string) => today.slice(0, 7);

const getNextMonthStart = (month: string) => {
	const [year, monthNumber] = month.split('-').map(Number);
	return new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
};

const getCurrentYear = (today: string) => today.slice(0, 4);

const isValidMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

const isValidYear = (value: string) => /^\d{4}$/.test(value);

const makeUTCDate = (year: number, month: number, day: number) => {
	const date = new Date(0);
	date.setUTCFullYear(year, month, day);
	date.setUTCHours(0, 0, 0, 0);
	return date;
};

const getMonday = (date: Date) => {
	const monday = makeUTCDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
	monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
	return monday;
};

const getISOWeekKey = (date: Date) => {
	const monday = getMonday(date);
	const thursday = new Date(monday);
	thursday.setUTCDate(thursday.getUTCDate() + 3);
	const weekYear = thursday.getUTCFullYear();
	const firstMonday = getMonday(makeUTCDate(weekYear, 0, 4));
	const weekNumber = Math.floor((monday.getTime() - firstMonday.getTime()) / 604_800_000) + 1;
	return `${weekYear}-W${pad(weekNumber)}`;
};

const getISOWeekStart = (value: string) => {
	const match = /^(\d{4})-W(\d{2})$/.exec(value);
	if (!match) return null;

	const year = Number(match[1]);
	const weekNumber = Number(match[2]);
	if (weekNumber < 1 || weekNumber > 53) return null;

	const firstMonday = getMonday(makeUTCDate(year, 0, 4));
	const start = new Date(firstMonday);
	start.setUTCDate(start.getUTCDate() + (weekNumber - 1) * 7);
	return getISOWeekKey(start) === value ? start : null;
};

const getCurrentWeek = (today: string) => getISOWeekKey(new Date(`${today}T00:00:00Z`));

const formatDateKey = (date: Date) => date.toISOString().slice(0, 10);

const buildDayKeys = (start: Date) =>
	Array.from({ length: 7 }, (_, index) => {
		const date = new Date(start);
		date.setUTCDate(date.getUTCDate() + index);
		return formatDateKey(date);
	});

const getTrendStart = (period: CalendarReportPeriod, month: string) => {
	if (period === 'year') return `${month.slice(0, 4)}-01`;

	const [year, monthNumber] = month.split('-').map(Number);
	const start = new Date(Date.UTC(year, monthNumber - 12, 1));
	return `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}`;
};

const buildMonthKeys = (startKey: string) => {
	const [year, monthNumber] = startKey.split('-').map(Number);
	return Array.from({ length: 12 }, (_, index) => {
		const date = new Date(Date.UTC(year, monthNumber - 1 + index, 1));
		return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
	});
};

const summarize = (items: Transaction[]) => {
	let income = 0;
	let expense = 0;

	for (const item of items) {
		if (item.type === 'income') income += item.amount;
		else expense += item.amount;
	}

	return { income, expense, net: income - expense };
};

export const load: ServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	const timezone = normalizeTimeZone(locals.user.timezone);
	const today = getDateStringInTimeZone(timezone);

	await ensureBaseIncomePosted(
		{
			userId: locals.user.id,
			baseIncome: locals.user.baseIncome,
			monthlyIncomeDay: locals.user.monthlyIncomeDay
		},
		timezone
	);

	const rawPeriod = url.searchParams.get('period');
	const period: ReportPeriod = rawPeriod === 'year' || rawPeriod === 'week' ? rawPeriod : 'month';
	const requestedMonth = url.searchParams.get('month') ?? getCurrentMonth(today);
	const requestedYear = url.searchParams.get('year') ?? getCurrentYear(today);
	const requestedWeek = url.searchParams.get('week') ?? getCurrentWeek(today);
	const month = isValidMonth(requestedMonth) ? requestedMonth : getCurrentMonth(today);
	const year = isValidYear(requestedYear) ? requestedYear : getCurrentYear(today);
	const requestedWeekStart = getISOWeekStart(requestedWeek);
	const week = requestedWeekStart ? requestedWeek : getCurrentWeek(today);
	const weekStart = requestedWeekStart ?? getISOWeekStart(week)!;
	const weekEndDate = new Date(weekStart);
	weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
	const nextWeekStart = new Date(weekStart);
	nextWeekStart.setUTCDate(nextWeekStart.getUTCDate() + 7);
	const weekStartKey = formatDateKey(weekStart);
	const weekEndKey = formatDateKey(weekEndDate);
	const nextWeekStartKey = formatDateKey(nextWeekStart);
	const reportKey = period === 'month' ? month : period === 'year' ? year : week;

	// Only fetch the date range needed for this report (the period plus its trend
	// window) instead of every transaction the user has ever recorded.
	let rangeStart: string;
	let rangeEnd: string;
	if (period === 'week') {
		rangeStart = weekStartKey;
		rangeEnd = nextWeekStartKey;
	} else if (period === 'month') {
		rangeStart = `${getTrendStart('month', month)}-01`;
		rangeEnd = getNextMonthStart(month);
	} else {
		rangeStart = `${year}-01-01`;
		rangeEnd = `${Number(year) + 1}-01-01`;
	}

	const allTransactions = await db
		.select()
		.from(transactions)
		.where(
			and(
				eq(transactions.userId, locals.user.id),
				gte(transactions.date, rangeStart),
				lt(transactions.date, rangeEnd)
			)
		)
		.orderBy(desc(transactions.date), desc(transactions.id));

	const periodTransactions =
		period === 'week'
			? allTransactions.filter((item) => item.date >= weekStartKey && item.date < nextWeekStartKey)
			: period === 'month'
				? allTransactions.filter((item) => item.date.startsWith(`${month}-`))
				: allTransactions.filter((item) => item.date.startsWith(`${year}-`));

	const summary = summarize(periodTransactions);

	const categoryMap = new Map<string, number>();
	for (const item of periodTransactions) {
		if (item.type === 'expense') {
			const category = item.category || 'General';
			categoryMap.set(category, (categoryMap.get(category) ?? 0) + item.amount);
		}
	}

	const categories: CategoryTotal[] = Array.from(categoryMap, ([category, amount]) => ({
		category,
		amount
	}))
		.sort((a, b) => b.amount - a.amount)
		.slice(0, 8);

	// Filter options always reflect the whole period, not the current filtered view.
	const filterCategories = Array.from(
		new Set(periodTransactions.map((item) => item.category || 'General'))
	).sort((a, b) => a.localeCompare(b));

	const query = (url.searchParams.get('q') ?? '').trim().slice(0, MAX_TRANSACTION_TITLE_LENGTH);
	const normalizedQuery = query.toLowerCase();
	const requestedType = url.searchParams.get('type');
	const type: 'all' | 'income' | 'expense' =
		requestedType === 'income' || requestedType === 'expense' ? requestedType : 'all';
	const requestedCategory = (url.searchParams.get('category') ?? '').trim();
	const category = requestedCategory.length <= MAX_CATEGORY_LENGTH ? requestedCategory : '';

	const matchingTransactions = periodTransactions.filter((item) => {
		if (type !== 'all' && item.type !== type) return false;
		if (category && item.category !== category) return false;
		if (normalizedQuery) {
			const haystack = `${item.title} ${item.category}`.toLowerCase();
			if (!haystack.includes(normalizedQuery)) return false;
		}
		return true;
	});

	const trend: TrendPoint[] =
		period === 'week'
			? buildDayKeys(weekStart).map((key) => {
					const totals = summarize(periodTransactions.filter((item) => item.date === key));
					return { key, income: totals.income, expense: totals.expense };
				})
			: buildMonthKeys(getTrendStart(period, reportKey)).map((key) => {
					const items = allTransactions.filter((item) => item.date.startsWith(`${key}-`));
					const totals = summarize(items);
					return {
						key,
						income: totals.income,
						expense: totals.expense
					};
				});

	const PAGE_SIZE = 100;
	const requestedPage = Number(url.searchParams.get('page') ?? '1');
	const requestedPageNumber =
		Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
	const totalTransactions = matchingTransactions.length;
	const pageCount = Math.max(1, Math.ceil(totalTransactions / PAGE_SIZE));
	const page = Math.min(requestedPageNumber, pageCount);
	const pagedTransactions = matchingTransactions.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

	return {
		period,
		reportKey,
		month,
		year,
		week,
		weekStart: weekStartKey,
		weekEnd: weekEndKey,
		summary,
		categories,
		trend,
		transactions: pagedTransactions,
		page,
		pageCount,
		totalTransactions,
		periodTransactionCount: periodTransactions.length,
		filterCategories,
		filters: {
			q: query,
			type,
			category
		}
	};
};
