import { describe, expect, it } from 'vitest';
import {
	DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS,
	MAX_CONTACT_MESSAGE_RETENTION_DAYS,
	getContactMessageRetentionCutoff,
	normalizeContactMessageRetentionDays
} from './contact-retention.js';

describe('contact message retention helpers', () => {
	it('uses one week when the retention setting is missing or invalid', () => {
		for (const value of [
			undefined,
			'',
			'   ',
			'0',
			'-7',
			'7.5',
			'abc',
			'7days',
			String(MAX_CONTACT_MESSAGE_RETENTION_DAYS + 1)
		]) {
			expect(normalizeContactMessageRetentionDays(value)).toBe(
				DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS
			);
		}

		for (const value of [0, -1, 1.5, Number.NaN, MAX_CONTACT_MESSAGE_RETENTION_DAYS + 1]) {
			expect(normalizeContactMessageRetentionDays(value)).toBe(
				DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS
			);
		}
	});

	it('accepts whole-day values within the supported range', () => {
		expect(normalizeContactMessageRetentionDays('1')).toBe(1);
		expect(normalizeContactMessageRetentionDays(' 7 ')).toBe(7);
		expect(normalizeContactMessageRetentionDays(MAX_CONTACT_MESSAGE_RETENTION_DAYS)).toBe(
			MAX_CONTACT_MESSAGE_RETENTION_DAYS
		);
	});

	it('computes the cutoff from the requested number of days', () => {
		const now = Date.UTC(2026, 11, 23, 12, 0, 0);
		expect(getContactMessageRetentionCutoff(7, now).getTime()).toBe(now - 7 * 24 * 60 * 60 * 1000);
		expect(getContactMessageRetentionCutoff(0, now).getTime()).toBe(
			now - DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS * 24 * 60 * 60 * 1000
		);
	});
});
