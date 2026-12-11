import { describe, expect, it } from 'vitest';
import {
	buildCashFlowForecast,
	getNextOccurrenceDate,
	type RecurringRuleLike
} from './recurring.js';

const makeRule = (overrides: Partial<RecurringRuleLike> = {}): RecurringRuleLike => ({
	id: 'rule-1',
	title: 'Rent',
	amount: 1000,
	type: 'expense',
	category: 'Bills',
	frequency: 'monthly',
	startDate: '2026-01-01',
	nextDate: '2026-01-01',
	occurrencesMade: 0,
	endDate: null,
	isActive: true,
	...overrides
});

describe('getNextOccurrenceDate', () => {
	it('keeps monthly schedules anchored to the original day', () => {
		expect(getNextOccurrenceDate('2026-01-31', 'monthly', 1)).toBe('2026-02-28');
		expect(getNextOccurrenceDate('2026-01-31', 'monthly', 2)).toBe('2026-03-31');
	});

	it('handles leap years', () => {
		expect(getNextOccurrenceDate('2024-01-31', 'monthly', 1)).toBe('2024-02-29');
	});

	it('advances weekly and yearly schedules', () => {
		expect(getNextOccurrenceDate('2026-01-01', 'weekly', 2)).toBe('2026-01-15');
		expect(getNextOccurrenceDate('2024-02-29', 'yearly', 1)).toBe('2025-02-28');
	});
});

describe('buildCashFlowForecast', () => {
	it('projects weekly occurrences inside the horizon', () => {
		const forecast = buildCashFlowForecast(
			[makeRule({ frequency: 'weekly', startDate: '2026-01-01', nextDate: '2026-01-01' })],
			{ today: '2026-01-01', horizonDays: 30 }
		);

		expect(forecast.occurrences.map((occurrence) => occurrence.date)).toEqual([
			'2026-01-01',
			'2026-01-08',
			'2026-01-15',
			'2026-01-22',
			'2026-01-29'
		]);
		expect(forecast.summary).toEqual({
			income: 0,
			expense: 5000,
			net: -5000,
			count: 5
		});
	});

	it('skips past-due occurrences and stops at the end date', () => {
		const forecast = buildCashFlowForecast(
			[makeRule({ startDate: '2026-01-31', nextDate: '2026-01-31', endDate: '2026-03-31' })],
			{ today: '2026-02-15', horizonDays: 90 }
		);

		expect(forecast.occurrences.map((occurrence) => occurrence.date)).toEqual([
			'2026-02-28',
			'2026-03-31'
		]);
	});

	it('ignores inactive schedules and those past their end date', () => {
		const forecast = buildCashFlowForecast(
			[
				makeRule({ id: 'inactive', isActive: false }),
				makeRule({
					id: 'completed',
					nextDate: '2026-03-01',
					startDate: '2026-03-01',
					endDate: '2026-02-01'
				})
			],
			{ today: '2026-01-01', horizonDays: 365 }
		);

		expect(forecast.occurrences).toEqual([]);
		expect(forecast.summary.count).toBe(0);
	});

	it('combines income and bills and groups them by month', () => {
		const forecast = buildCashFlowForecast(
			[
				makeRule({
					id: 'salary',
					title: 'Salary',
					amount: 10000,
					type: 'income',
					category: 'Salary'
				}),
				makeRule({ id: 'rent', title: 'Rent', amount: 3000, type: 'expense', category: 'Bills' })
			],
			{ today: '2026-01-15', horizonDays: 60 }
		);

		expect(forecast.summary).toEqual({
			income: 20000,
			expense: 6000,
			net: 14000,
			count: 4
		});
		expect(forecast.months.map((month) => month.key)).toEqual(['2026-02', '2026-03']);
		expect(forecast.months[0].occurrences).toHaveLength(2);
	});
});
