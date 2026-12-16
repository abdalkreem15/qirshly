import { describe, expect, it } from 'vitest';
import { CONTACT_MESSAGE_MAX_LENGTH, CONTACT_MESSAGE_MIN_LENGTH } from '#lib/contact.js';
import { MAX_CONTACT_ATTACHMENT_BYTES } from '#lib/contact-attachment.js';
import { validateContactForm } from './contact-validation.js';
import { IMAGE_FIXTURES } from './test-image-fixtures.js';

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

const fileFor = (mimeType: keyof typeof IMAGE_FIXTURES): File => {
	const fixture = IMAGE_FIXTURES[mimeType];
	return new File(
		[
			fixture.bytes.buffer.slice(
				fixture.bytes.byteOffset,
				fixture.bytes.byteOffset + fixture.bytes.byteLength
			) as ArrayBuffer
		],
		fixture.name,
		{ type: mimeType }
	);
};

describe('validateContactForm', () => {
	it('accepts a valid submission and trims/normalizes its fields', async () => {
		const result = await validateContactForm(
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
			replyEmail: 'person@example.com',
			attachment: null,
			uploadToken: null
		});
	});

	it('requires confirmation when a reply email is provided', async () => {
		for (const replyEmailConfirmed of ['', '0', 'true']) {
			const result = await validateContactForm(
				makeForm({ replyEmail: 'person@example.com', replyEmailConfirmed })
			);

			expect(result.kind).toBe('invalid');
			if (result.kind !== 'invalid') return;
			expect(result.fieldErrors.replyEmailConfirmed).toBe('contact.errors.emailConfirmRequired');
		}
	});

	it('accepts an empty optional reply email without confirmation', async () => {
		const result = await validateContactForm(
			makeForm({ replyEmail: '   ', replyEmailConfirmed: '1' })
		);
		expect(result.kind).toBe('valid');
		if (result.kind !== 'valid') return;
		expect(result.value.replyEmail).toBe(null);
	});

	it('accepts a short greeting such as hello', async () => {
		const result = await validateContactForm(makeForm({ message: 'hello' }));
		expect(result.kind).toBe('valid');
		if (result.kind !== 'valid') return;
		expect(result.value.message).toBe('hello');
	});

	it('counts Unicode code points instead of UTF-16 code units', async () => {
		const message = '😀'.repeat(CONTACT_MESSAGE_MIN_LENGTH);
		expect(message.length).toBeGreaterThan(CONTACT_MESSAGE_MIN_LENGTH);

		const atMinimum = await validateContactForm(makeForm({ message }));
		expect(atMinimum.kind).toBe('valid');

		const tooLong = '😀'.repeat(CONTACT_MESSAGE_MAX_LENGTH + 1);
		const overMaximum = await validateContactForm(makeForm({ message: tooLong }));
		expect(overMaximum.kind).toBe('invalid');
		if (overMaximum.kind !== 'invalid') return;
		expect(overMaximum.fieldErrors.message).toBe('contact.errors.messageTooLong');
	});

	it('rejects blank, too-short, and too-long messages', async () => {
		const blank = await validateContactForm(makeForm({ message: ' \n\t ' }));
		expect(blank.kind).toBe('invalid');
		if (blank.kind === 'invalid') {
			expect(blank.fieldErrors.message).toBe('contact.errors.messageRequired');
		}

		const short = await validateContactForm(
			makeForm({ message: 'a'.repeat(CONTACT_MESSAGE_MIN_LENGTH - 1) })
		);
		expect(short.kind).toBe('invalid');
		if (short.kind === 'invalid') {
			expect(short.fieldErrors.message).toBe('contact.errors.messageTooShort');
		}

		const long = await validateContactForm(
			makeForm({ message: 'a'.repeat(CONTACT_MESSAGE_MAX_LENGTH + 1) })
		);
		expect(long.kind).toBe('invalid');
		if (long.kind === 'invalid') {
			expect(long.fieldErrors.message).toBe('contact.errors.messageTooLong');
		}
	});

	it('normalizes line endings and rejects disallowed control characters', async () => {
		const multiline = `${validMessage}\r\nSecond line\rThird line`;
		const normalized = await validateContactForm(makeForm({ message: multiline }));
		expect(normalized.kind).toBe('valid');
		if (normalized.kind === 'valid') {
			expect(normalized.value.message).toContain('Second line\nThird line');
			expect(normalized.value.message).not.toContain('\r');
		}

		const withNull = await validateContactForm(makeForm({ message: `${validMessage}\u0000` }));
		expect(withNull.kind).toBe('invalid');
		if (withNull.kind === 'invalid') {
			expect(withNull.fieldErrors.message).toBe('contact.errors.messageInvalid');
		}
	});

	it('rejects categories outside the explicit allowlist', async () => {
		for (const category of ['', 'spam', 'BUG_REPORT', 'bug_report\u0000']) {
			const result = await validateContactForm(makeForm({ category }));
			expect(result.kind).toBe('invalid');
			if (result.kind === 'invalid') {
				expect(result.fieldErrors.category).toBe('contact.errors.category');
			}
		}
	});

	it('validates the optional email address when present', async () => {
		for (const email of ['not-an-email', 'a@b', 'a@b.c\nBcc: x@y.z', 'a b@example.com']) {
			const result = await validateContactForm(makeForm({ replyEmail: email }));
			expect(result.kind).toBe('invalid');
			if (result.kind === 'invalid') {
				expect(result.fieldErrors.replyEmail).toBe('contact.errors.email');
			}
		}
	});

	it('rejects unexpected, duplicate, missing, and non-string fields', async () => {
		const unexpected = await validateContactForm(makeForm({ userId: 'forged-user-id' }));
		expect(unexpected.kind).toBe('invalid');
		if (unexpected.kind === 'invalid') {
			expect(unexpected.formError).toBe('contact.errors.invalidRequest');
		}

		const duplicate = makeForm();
		duplicate.append('category', 'general_inquiry');
		const duplicateResult = await validateContactForm(duplicate);
		expect(duplicateResult.kind).toBe('invalid');
		if (duplicateResult.kind === 'invalid') {
			expect(duplicateResult.formError).toBe('contact.errors.invalidRequest');
		}

		const file = makeForm({
			message: new File(['hello'], 'message.txt', { type: 'text/plain' })
		});
		const fileResult = await validateContactForm(file);
		expect(fileResult.kind).toBe('invalid');
		if (fileResult.kind === 'invalid') {
			expect(fileResult.formError).toBe('contact.errors.invalidRequest');
		}

		const missing = new FormData();
		const missingResult = await validateContactForm(missing);
		expect(missingResult.kind).toBe('invalid');
		if (missingResult.kind === 'invalid') {
			expect(missingResult.fieldErrors.category).toBe('contact.errors.category');
			expect(missingResult.fieldErrors.message).toBe('contact.errors.messageRequired');
		}
	});

	it('treats a filled honeypot as spam without validating the other fields', async () => {
		const result = await validateContactForm(
			makeForm({ website: 'https://spam.example', message: '' })
		);
		expect(result).toEqual({ kind: 'spam' });

		const emptyHoneypot = await validateContactForm(makeForm({ website: '   ' }));
		expect(emptyHoneypot.kind).toBe('valid');
	});

	it('validates one optional image and checks its real content and MIME consistency', async () => {
		for (const mimeType of Object.keys(IMAGE_FIXTURES) as Array<keyof typeof IMAGE_FIXTURES>) {
			const result = await validateContactForm(makeForm({ attachment: fileFor(mimeType) }));
			expect(result.kind).toBe('valid');
			if (result.kind !== 'valid') continue;
			expect(result.value.attachment?.mimeType).toBe(mimeType);
			expect(result.value.attachment?.byteSize).toBe(IMAGE_FIXTURES[mimeType].bytes.byteLength);
		}

		const spoofed = new File(
			[
				IMAGE_FIXTURES['image/png'].bytes.buffer.slice(
					IMAGE_FIXTURES['image/png'].bytes.byteOffset,
					IMAGE_FIXTURES['image/png'].bytes.byteOffset +
						IMAGE_FIXTURES['image/png'].bytes.byteLength
				) as ArrayBuffer
			],
			'photo.jpg',
			{
				type: 'image/jpeg'
			}
		);
		const spoofedResult = await validateContactForm(makeForm({ attachment: spoofed }));
		expect(spoofedResult.kind).toBe('invalid');
		if (spoofedResult.kind === 'invalid') {
			expect(spoofedResult.fieldErrors.attachment).toBe('contact.errors.attachmentUnsupported');
		}

		const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"></svg>'], 'image.svg', {
			type: 'image/svg+xml'
		});
		const svgResult = await validateContactForm(makeForm({ attachment: svg }));
		expect(svgResult.kind).toBe('invalid');
		if (svgResult.kind === 'invalid') {
			expect(svgResult.fieldErrors.attachment).toBe('contact.errors.attachmentUnsupported');
		}
	});

	it('rejects empty, oversized, multiple, and conflicting upload fields', async () => {
		const empty = new File([], 'empty.png', { type: 'image/png' });
		const emptyResult = await validateContactForm(makeForm({ attachment: empty }));
		expect(emptyResult.kind).toBe('invalid');
		if (emptyResult.kind === 'invalid') {
			expect(emptyResult.fieldErrors.attachment).toBe('contact.errors.attachmentEmpty');
		}

		const oversized = new File([new Uint8Array(MAX_CONTACT_ATTACHMENT_BYTES + 1)], 'huge.png', {
			type: 'image/png'
		});
		const oversizedResult = await validateContactForm(makeForm({ attachment: oversized }));
		expect(oversizedResult.kind).toBe('invalid');
		if (oversizedResult.kind === 'invalid') {
			expect(oversizedResult.fieldErrors.attachment).toBe('contact.errors.attachmentTooLarge');
		}

		const multiple = makeForm();
		multiple.set('attachment', fileFor('image/png'));
		multiple.append('attachment', fileFor('image/jpeg'));
		const multipleResult = await validateContactForm(multiple);
		expect(multipleResult.kind).toBe('invalid');
		if (multipleResult.kind === 'invalid') {
			expect(multipleResult.fieldErrors.attachment).toBe('contact.errors.attachmentMultiple');
		}

		const token = 'a'.repeat(43);
		const both = makeForm({ uploadToken: token, attachment: fileFor('image/png') });
		const bothResult = await validateContactForm(both);
		expect(bothResult.kind).toBe('invalid');
		if (bothResult.kind === 'invalid') {
			expect(bothResult.formError).toBe('contact.errors.invalidRequest');
		}

		const malformedToken = await validateContactForm(makeForm({ uploadToken: 'short' }));
		expect(malformedToken.kind).toBe('invalid');
		if (malformedToken.kind === 'invalid') {
			expect(malformedToken.formError).toBe('contact.errors.invalidRequest');
		}

		const staged = await validateContactForm(makeForm({ uploadToken: token }));
		expect(staged.kind).toBe('valid');
		if (staged.kind === 'valid') {
			expect(staged.value.uploadToken).toBe(token);
			expect(staged.value.attachment).toBe(null);
		}

		const placeholder = new File([], '', { type: 'application/octet-stream' });
		const placeholderResult = await validateContactForm(makeForm({ attachment: placeholder }));
		expect(placeholderResult.kind).toBe('valid');
		if (placeholderResult.kind === 'valid') {
			expect(placeholderResult.value.attachment).toBe(null);
		}
	});
});
