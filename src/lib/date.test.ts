import { describe, expect, it } from 'vitest';
import { getLocalDateString } from './date.js';

describe('getLocalDateString', () => {
	it('formats local date components with zero padding', () => {
		expect(getLocalDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
	});

	it('keeps the local calendar day at the end of the month', () => {
		expect(getLocalDateString(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
	});
});
