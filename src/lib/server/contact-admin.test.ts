import { describe, expect, it } from 'vitest';
import { isContactRetryAdmin, parseContactAdminEmails } from './contact-admin.js';

describe('contact notification admin policy', () => {
	it('uses CONTACT_ADMIN_EMAILS when configured', () => {
		expect(
			parseContactAdminEmails(' Owner@Example.com, ops@example.com ', 'recipient@example.com')
		).toEqual(['owner@example.com', 'ops@example.com']);
		expect(
			isContactRetryAdmin('OWNER@example.com', 'owner@example.com', 'recipient@example.com')
		).toBe(true);
		expect(
			isContactRetryAdmin('recipient@example.com', 'owner@example.com', 'recipient@example.com')
		).toBe(false);
	});

	it('falls back to CONTACT_EMAIL_TO recipients when no allowlist is configured', () => {
		expect(parseContactAdminEmails('', 'Owner@Example.com, ops@example.com')).toEqual([
			'owner@example.com',
			'ops@example.com'
		]);
		expect(parseContactAdminEmails(undefined, 'owner@example.com')).toEqual(['owner@example.com']);
		expect(isContactRetryAdmin('owner@example.com', '   ', 'owner@example.com')).toBe(true);
	});

	it('denies access for missing users and invalid or empty allowlists', () => {
		expect(isContactRetryAdmin(null, 'owner@example.com', 'owner@example.com')).toBe(false);
		expect(isContactRetryAdmin('', 'owner@example.com', 'owner@example.com')).toBe(false);
		expect(isContactRetryAdmin('not-an-email', 'owner@example.com', 'owner@example.com')).toBe(
			false
		);
		expect(isContactRetryAdmin('owner@example.com', 'not-an-email', 'owner@example.com')).toBe(
			false
		);
		expect(isContactRetryAdmin('owner@example.com', undefined, undefined)).toBe(false);
	});

	it('deduplicates allowlisted addresses', () => {
		expect(parseContactAdminEmails('owner@example.com, OWNER@example.com', undefined)).toEqual([
			'owner@example.com'
		]);
	});
});
