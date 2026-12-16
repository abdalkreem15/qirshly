import { describe, expect, it } from 'vitest';
import { CONTACT_MESSAGE_MAX_LENGTH, CONTACT_MESSAGE_MIN_LENGTH } from '#lib/contact.js';
import { validateContactForm } from './contact-validation.js';

const validMessage = 'This is a sufficiently long message for the developer.';

const makeForm = (overrides: Record<string, string | File> = {}): FormData => {
	const values: Record<string, string | File> = {
		category: 'bug_report',
		message: validMessage,
		replyEmail: '',
		replyEmailConfirmed: '',
		website: '',
		...overrides
	};

	const formData = new FormData();
	for (const [key, value] of Object.entries(values)) {
		if (value !== undefined) formData.set(key, value);
	}
	return formData;
};

describe('validateContactForm', () => {
	it('accepts a valid submission and trims/normalizes its fields', () => {
		const result = validateContactForm(
			makeForm({
				category: ' feature_request ',
				message: `  ${validMessage}  `,
				replyEmail: '  Person@Example.COM ',
				replyEmailConfirmed: '1'
			})
		);

		expect(result.kind).toBe('valid');
		if (result.kind !== 'valid') return;

		expect(result.value).toMatchObject({
			category: 'feature_request',
			message: validMessage,
			replyEmail: 'person@example.com'
		});
	});

	it('requires confirmation when a reply email is provided', () => {
		for (const replyEmailConfirmed of ['', '0', 'true']) {
			const result = validateContactForm(
				makeForm({ replyEmail: 'person@example.com', replyEmailConfirmed })
			);

			expect(result.kind).toBe('invalid');
			if (result.kind !== 'invalid') return;
			expect(result.fieldErrors.replyEmailConfirmed).toBe('contact.errors.emailConfirmRequired');
		}
	});

	it('accepts an empty optional reply email without confirmation', () => {
		const result = validateContactForm(makeForm({ replyEmail: '   ', replyEmailConfirmed: '1' }));
		expect(result.kind).toBe('valid');
		if (result.kind !== 'valid') return;
		expect(result.value.replyEmail).toBe(null);
	});

	it('accepts a short greeting such as hello', () => {
		const result = validateContactForm(makeForm({ message: 'hello' }));
		expect(result.kind).toBe('valid');
		if (result.kind !== 'valid') return;
		expect(result.value.message).toBe('hello');
	});

	it('counts Unicode code points instead of UTF-16 code units', () => {
		const message = '😀'.repeat(CONTACT_MESSAGE_MIN_LENGTH);
		expect(message.length).toBeGreaterThan(CONTACT_MESSAGE_MIN_LENGTH);

		const atMinimum = validateContactForm(makeForm({ message }));
		expect(atMinimum.kind).toBe('valid');

		const tooLong = '😀'.repeat(CONTACT_MESSAGE_MAX_LENGTH + 1);
		const overMaximum = validateContactForm(makeForm({ message: tooLong }));
		expect(overMaximum.kind).toBe('invalid');
		if (overMaximum.kind !== 'invalid') return;
		expect(overMaximum.fieldErrors.message).toBe('contact.errors.messageTooLong');
	});

	it('rejects blank, too-short, and too-long messages', () => {
		const blank = validateContactForm(makeForm({ message: ' \n\t ' }));
		expect(blank.kind).toBe('invalid');
		if (blank.kind === 'invalid') {
			expect(blank.fieldErrors.message).toBe('contact.errors.messageRequired');
		}

		const short = validateContactForm(
			makeForm({ message: 'a'.repeat(CONTACT_MESSAGE_MIN_LENGTH - 1) })
		);
		expect(short.kind).toBe('invalid');
		if (short.kind === 'invalid') {
			expect(short.fieldErrors.message).toBe('contact.errors.messageTooShort');
		}

		const long = validateContactForm(
			makeForm({ message: 'a'.repeat(CONTACT_MESSAGE_MAX_LENGTH + 1) })
		);
		expect(long.kind).toBe('invalid');
		if (long.kind === 'invalid') {
			expect(long.fieldErrors.message).toBe('contact.errors.messageTooLong');
		}
	});

	it('normalizes line endings and rejects disallowed control characters', () => {
		const multiline = `${validMessage}\r\nSecond line\rThird line`;
		const normalized = validateContactForm(makeForm({ message: multiline }));
		expect(normalized.kind).toBe('valid');
		if (normalized.kind === 'valid') {
			expect(normalized.value.message).toContain('Second line\nThird line');
			expect(normalized.value.message).not.toContain('\r');
		}

		const withNull = validateContactForm(makeForm({ message: `${validMessage}\u0000` }));
		expect(withNull.kind).toBe('invalid');
		if (withNull.kind === 'invalid') {
			expect(withNull.fieldErrors.message).toBe('contact.errors.messageInvalid');
		}
	});

	it('rejects categories outside the explicit allowlist', () => {
		for (const category of ['', 'spam', 'BUG_REPORT', 'bug_report\u0000']) {
			const result = validateContactForm(makeForm({ category }));
			expect(result.kind).toBe('invalid');
			if (result.kind === 'invalid') {
				expect(result.fieldErrors.category).toBe('contact.errors.category');
			}
		}
	});

	it('validates the optional email address when present', () => {
		for (const email of ['not-an-email', 'a@b', 'a@b.c\nBcc: x@y.z', 'a b@example.com']) {
			const result = validateContactForm(makeForm({ replyEmail: email }));
			expect(result.kind).toBe('invalid');
			if (result.kind === 'invalid') {
				expect(result.fieldErrors.replyEmail).toBe('contact.errors.email');
			}
		}
	});

	it('rejects unexpected, duplicate, missing, and non-string fields', () => {
		const unexpected = validateContactForm(makeForm({ userId: 'forged-user-id' }));
		expect(unexpected.kind).toBe('invalid');
		if (unexpected.kind === 'invalid') {
			expect(unexpected.formError).toBe('contact.errors.invalidRequest');
		}

		const duplicate = makeForm();
		duplicate.append('category', 'general_inquiry');
		const duplicateResult = validateContactForm(duplicate);
		expect(duplicateResult.kind).toBe('invalid');
		if (duplicateResult.kind === 'invalid') {
			expect(duplicateResult.formError).toBe('contact.errors.invalidRequest');
		}

		const file = makeForm({ message: new File(['hello'], 'message.txt', { type: 'text/plain' }) });
		const fileResult = validateContactForm(file);
		expect(fileResult.kind).toBe('invalid');
		if (fileResult.kind === 'invalid') {
			expect(fileResult.formError).toBe('contact.errors.invalidRequest');
		}

		const missing = new FormData();
		const missingResult = validateContactForm(missing);
		expect(missingResult.kind).toBe('invalid');
		if (missingResult.kind === 'invalid') {
			expect(missingResult.fieldErrors.category).toBe('contact.errors.category');
			expect(missingResult.fieldErrors.message).toBe('contact.errors.messageRequired');
		}
	});

	it('treats a filled honeypot as spam without validating the other fields', () => {
		const result = validateContactForm(makeForm({ website: 'https://spam.example', message: '' }));
		expect(result).toEqual({ kind: 'spam' });

		const emptyHoneypot = validateContactForm(makeForm({ website: '   ' }));
		expect(emptyHoneypot.kind).toBe('valid');
	});
});
