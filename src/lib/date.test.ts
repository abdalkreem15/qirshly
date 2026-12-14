import { describe, expect, it } from 'vitest';
import {
	DEFAULT_TIME_ZONE,
	getDateStringInTimeZone,
	getLocalDateString,
	isValidTimeZone,
	normalizeTimeZone
} from './date.js';

describe('getLocalDateString', () => {
	it('formats local date components with zero padding', () => {
		expect(getLocalDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
	});

	it('keeps the local calendar day at the end of the month', () => {
		expect(getLocalDateString(new Date(2026, 11, 31, 0, 1))).toBe('2026-12-31');
	});
});

describe('getDateStringInTimeZone', () => {
	it('uses the requested timezone instead of the server timezone', () => {
		const instant = new Date('2026-12-31T22:30:00.000Z');
		expect(getDateStringInTimeZone('UTC', instant)).toBe('2026-12-31');
		expect(getDateStringInTimeZone('Africa/Cairo', instant)).toBe('2027-01-01');
	});

	it('falls back to the app timezone for invalid values', () => {
		expect(getDateStringInTimeZone('Not/AZone', new Date('2026-06-01T00:00:00.000Z'))).toBe(
			getDateStringInTimeZone(DEFAULT_TIME_ZONE, new Date('2026-06-01T00:00:00.000Z'))
		);
	});
});

describe('timezone validation', () => {
	it('accepts IANA zones and rejects unknown ones', () => {
		expect(isValidTimeZone('Africa/Cairo')).toBe(true);
		expect(isValidTimeZone('Not/AZone')).toBe(false);
		expect(isValidTimeZone('')).toBe(false);
	});

	it('normalizes missing or invalid zones to the default', () => {
		expect(normalizeTimeZone(undefined)).toBe(DEFAULT_TIME_ZONE);
		expect(normalizeTimeZone('Invalid/Zone')).toBe(DEFAULT_TIME_ZONE);
		expect(normalizeTimeZone('Europe/London')).toBe('Europe/London');
	});
});
