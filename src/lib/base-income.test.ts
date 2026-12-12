import { describe, expect, it } from 'vitest';
import { getBaseIncomePostDate, isBaseIncomeDue } from './base-income.js';

describe('getBaseIncomePostDate', () => {
	it('uses the configured day when it exists in the month', () => {
		expect(getBaseIncomePostDate('2026-01', 15)).toBe('2026-01-15');
		expect(getBaseIncomePostDate('2026-12', 1)).toBe('2026-12-01');
	});

	it('clamps to the last day of shorter months', () => {
		expect(getBaseIncomePostDate('2026-02', 31)).toBe('2026-02-28');
		expect(getBaseIncomePostDate('2028-02', 31)).toBe('2028-02-29');
		expect(getBaseIncomePostDate('2026-04', 31)).toBe('2026-04-30');
		expect(getBaseIncomePostDate('2026-04', 30)).toBe('2026-04-30');
	});
});

describe('isBaseIncomeDue', () => {
	it('is due on and after the effective payday', () => {
		expect(isBaseIncomeDue('2026-02', 31, '2026-02-27')).toBe(false);
		expect(isBaseIncomeDue('2026-02', 31, '2026-02-28')).toBe(true);
		expect(isBaseIncomeDue('2026-02', 31, '2026-03-01')).toBe(true);
		expect(isBaseIncomeDue('2026-12', 25, '2026-12-12')).toBe(false);
		expect(isBaseIncomeDue('2026-12', 25, '2026-12-25')).toBe(true);
		expect(isBaseIncomeDue('2026-12', 25, '2026-12-26')).toBe(true);
	});
});
