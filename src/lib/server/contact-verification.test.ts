import { describe, expect, it } from 'vitest';
import {
	createContactVerificationSecret,
	hashContactVerificationSecret,
	isValidContactVerificationSecret
} from './contact-verification.js';

describe('contact verification secrets', () => {
	it('generates 256-bit URL-safe tokens that pass format validation', () => {
		const first = createContactVerificationSecret();
		const second = createContactVerificationSecret();

		expect(first).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(second).toMatch(/^[A-Za-z0-9_-]{43}$/);
		expect(first).not.toBe(second);
		expect(isValidContactVerificationSecret(first)).toBe(true);
	});

	it('stores only a deterministic SHA-256 hash of the token', () => {
		const token = createContactVerificationSecret();
		const hash = hashContactVerificationSecret(token);

		expect(hash).toMatch(/^[0-9a-f]{64}$/);
		expect(hash).not.toContain(token);
		expect(hashContactVerificationSecret(token)).toBe(hash);
		expect(hashContactVerificationSecret(createContactVerificationSecret())).not.toBe(hash);
	});

	it('rejects missing, short, long, or non-URL-safe tokens', () => {
		for (const value of [null, undefined, '', 'short', `${'a'.repeat(44)}`, `${'a'.repeat(42)}+`]) {
			expect(isValidContactVerificationSecret(value)).toBe(false);
		}
	});
});
