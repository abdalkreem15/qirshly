import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONTACT_REQUEST_MAX_BYTES } from '#lib/contact.js';

const mocks = vi.hoisted(() => ({
	loadContactUpload: vi.fn(),
	deleteContactUploadByHash: vi.fn(),
	submitContactMessage: vi.fn(),
	getContactNotificationConfig: vi.fn(),
	processContactNotification: vi.fn(),
	isContactNotificationAdmin: vi.fn(),
	retryContactNotifications: vi.fn()
}));

vi.mock('$app/env', () => ({ dev: false }));

vi.mock('#lib/server/contact-upload.js', () => ({
	loadContactUpload: mocks.loadContactUpload,
	deleteContactUploadByHash: mocks.deleteContactUploadByHash
}));

vi.mock('#lib/server/contact-submissions.js', () => ({
	submitContactMessage: mocks.submitContactMessage
}));

vi.mock('#lib/server/contact-notification.js', () => ({
	getContactNotificationConfig: mocks.getContactNotificationConfig,
	processContactNotification: mocks.processContactNotification,
	isContactNotificationAdmin: mocks.isContactNotificationAdmin,
	retryContactNotifications: mocks.retryContactNotifications
}));

import { actions } from './+page.server.js';
import { IMAGE_FIXTURES } from '#lib/server/test-image-fixtures.js';

const submitAction = actions.submit;
const pngFixture = IMAGE_FIXTURES['image/png'];
const pngBase64 = Buffer.from(pngFixture.bytes).toString('base64');
const uploadToken = 'a'.repeat(43);
const uploadTokenHash = 'b'.repeat(64);
const messageId = '11111111-2222-4333-8444-555555555555';
const validMessage = 'This is a sufficiently long message for the developer.';

const makeFormRequest = (fields: Record<string, string | File>): Request => {
	const body = new FormData();
	for (const [key, value] of Object.entries(fields)) {
		body.set(key, value);
	}
	return new Request('https://qirshly.test/contact?/submit', {
		method: 'POST',
		body
	});
};

const makeFormFields = (overrides: Record<string, string | File> = {}) => ({
	category: 'bug_report',
	message: validMessage,
	replyEmail: '',
	replyEmailConfirmed: '',
	website: '',
	...overrides
});

const makeEvent = (request: Request) => {
	const cookiesSet = vi.fn();
	const cookiesDelete = vi.fn();
	const setHeaders = vi.fn();
	const event = {
		request,
		locals: { user: null },
		cookies: {
			set: cookiesSet,
			delete: cookiesDelete,
			get: vi.fn()
		},
		getClientAddress: () => '203.0.113.10',
		setHeaders
	};

	return {
		event: event as unknown as Parameters<typeof submitAction>[0],
		cookiesSet,
		cookiesDelete,
		setHeaders
	};
};

const acceptedSubmission = {
	outcome: 'accepted',
	messageId
};
const stagedAttachment = {
	mimeType: 'image/png',
	byteSize: pngFixture.bytes.byteLength,
	data: pngBase64
};

describe('contact form submit action', () => {
	beforeEach(() => {
		for (const mock of Object.values(mocks)) {
			mock.mockReset();
		}
		mocks.getContactNotificationConfig.mockReturnValue(null);
		mocks.processContactNotification.mockResolvedValue('sent');
		mocks.isContactNotificationAdmin.mockReturnValue(false);
		mocks.retryContactNotifications.mockResolvedValue({
			configured: true,
			claimed: 0,
			sent: 0,
			failed: 0,
			errors: 0
		});
		mocks.deleteContactUploadByHash.mockResolvedValue(undefined);
	});

	it('rejects malformed multipart submissions without loading or storing anything', async () => {
		const malformed = new Request('https://qirshly.test/contact?/submit', {
			method: 'POST',
			headers: { 'content-type': 'multipart/form-data; boundary=broken' },
			body: '--different-boundary\r\nContent-Disposition: form-data; name="message"\r\n\r\nhello\r\n--different-boundary--\r\n'
		});
		const result = await submitAction(makeEvent(malformed).event);

		expect(result).toMatchObject({
			status: 400,
			data: {
				fieldErrors: {
					category: 'contact.errors.category',
					message: 'contact.errors.messageRequired'
				}
			}
		});
		expect(mocks.loadContactUpload).not.toHaveBeenCalled();
		expect(mocks.submitContactMessage).not.toHaveBeenCalled();
	});

	it('rejects oversized direct bodies before reading or storing them', async () => {
		const oversized = new Request('https://qirshly.test/contact?/submit', {
			method: 'POST',
			headers: {
				'content-type': 'multipart/form-data; boundary=boundary',
				'content-length': String(CONTACT_REQUEST_MAX_BYTES + 1)
			},
			body: 'small'
		});
		const result = await submitAction(makeEvent(oversized).event);

		expect(result).toMatchObject({
			status: 413,
			data: { formError: 'contact.errors.tooLarge' }
		});
		expect(mocks.loadContactUpload).not.toHaveBeenCalled();
		expect(mocks.submitContactMessage).not.toHaveBeenCalled();
	});

	it('submits a direct no-JavaScript multipart image with its validated bytes', async () => {
		mocks.submitContactMessage.mockResolvedValue(acceptedSubmission);
		const request = makeFormRequest(
			makeFormFields({
				attachment: new File(
					[
						pngFixture.bytes.buffer.slice(
							pngFixture.bytes.byteOffset,
							pngFixture.bytes.byteOffset + pngFixture.bytes.byteLength
						) as ArrayBuffer
					],
					'photo.png',
					{ type: 'image/png' }
				)
			})
		);
		const { event, cookiesSet } = makeEvent(request);

		await expect(submitAction(event)).rejects.toMatchObject({
			status: 303,
			location: '/contact'
		});

		expect(mocks.loadContactUpload).not.toHaveBeenCalled();
		expect(mocks.submitContactMessage).toHaveBeenCalledWith(
			expect.objectContaining({
				category: 'bug_report',
				message: validMessage,
				attachment: stagedAttachment,
				uploadTokenHash: null
			})
		);
		expect(cookiesSet).toHaveBeenCalledWith(
			'qirshly_contact_sent',
			'image',
			expect.objectContaining({ path: '/contact', httpOnly: true, sameSite: 'lax' })
		);
	});

	it('loads and consumes a sealed staged upload when submitting the form', async () => {
		mocks.loadContactUpload.mockResolvedValue({
			ok: true,
			attachment: stagedAttachment,
			tokenHash: uploadTokenHash
		});
		mocks.submitContactMessage.mockResolvedValue(acceptedSubmission);
		const request = makeFormRequest(makeFormFields({ uploadToken }));
		const { event, cookiesSet } = makeEvent(request);

		await expect(submitAction(event)).rejects.toMatchObject({
			status: 303,
			location: '/contact'
		});

		expect(mocks.loadContactUpload).toHaveBeenCalledWith(uploadToken);
		expect(mocks.submitContactMessage).toHaveBeenCalledWith(
			expect.objectContaining({
				attachment: stagedAttachment,
				uploadTokenHash,
				clientAddress: '203.0.113.10',
				userId: null
			})
		);
		expect(cookiesSet).toHaveBeenCalledWith(
			'qirshly_contact_sent',
			'image',
			expect.objectContaining({ path: '/contact', httpOnly: true, sameSite: 'lax' })
		);
	});

	it('rejects invalid or expired staged uploads before submission', async () => {
		mocks.loadContactUpload.mockResolvedValue({
			ok: false,
			errorCode: 'contact.errors.attachmentExpired'
		});
		const result = await submitAction(
			makeEvent(makeFormRequest(makeFormFields({ uploadToken }))).event
		);

		expect(result).toMatchObject({
			status: 400,
			data: {
				fieldErrors: { attachment: 'contact.errors.attachmentExpired' },
				values: { category: 'bug_report', message: validMessage }
			}
		});
		expect(mocks.submitContactMessage).not.toHaveBeenCalled();

		mocks.loadContactUpload.mockResolvedValue({
			ok: true,
			attachment: stagedAttachment,
			tokenHash: uploadTokenHash
		});
		mocks.submitContactMessage.mockResolvedValue({ outcome: 'upload_expired' });
		const expiredResult = await submitAction(
			makeEvent(makeFormRequest(makeFormFields({ uploadToken }))).event
		);
		expect(expiredResult).toMatchObject({
			status: 400,
			data: { fieldErrors: { attachment: 'contact.errors.attachmentExpired' } }
		});
		expect(mocks.deleteContactUploadByHash).toHaveBeenCalledWith(uploadTokenHash);

		mocks.deleteContactUploadByHash.mockClear();
		mocks.submitContactMessage.mockResolvedValue({ outcome: 'upload_invalid' });
		const invalidResult = await submitAction(
			makeEvent(makeFormRequest(makeFormFields({ uploadToken }))).event
		);
		expect(invalidResult).toMatchObject({
			status: 400,
			data: { fieldErrors: { attachment: 'contact.errors.attachmentUnsupported' } }
		});
		expect(mocks.deleteContactUploadByHash).toHaveBeenCalledWith(uploadTokenHash);
	});

	it('keeps a stored image submission successful when notification delivery fails', async () => {
		mocks.loadContactUpload.mockResolvedValue({
			ok: true,
			attachment: stagedAttachment,
			tokenHash: uploadTokenHash
		});
		mocks.submitContactMessage.mockResolvedValue(acceptedSubmission);
		mocks.getContactNotificationConfig.mockReturnValue({
			apiKey: 're_test_key',
			from: 'qirshly <contact@example.com>',
			to: ['developer@example.com'],
			endpoint: 'https://api.resend.com/emails'
		});
		mocks.processContactNotification.mockRejectedValue(new Error('provider unavailable'));
		const request = makeFormRequest(makeFormFields({ uploadToken }));
		const { event, cookiesSet } = makeEvent(request);
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

		try {
			await expect(submitAction(event)).rejects.toMatchObject({
				status: 303,
				location: '/contact'
			});
		} finally {
			consoleError.mockRestore();
		}

		expect(mocks.processContactNotification).toHaveBeenCalledWith(
			messageId,
			expect.objectContaining({ endpoint: 'https://api.resend.com/emails' })
		);
		expect(cookiesSet).toHaveBeenCalledWith('qirshly_contact_sent', 'image', expect.any(Object));
	});

	it('returns rate-limit feedback with Retry-After and no success cookie', async () => {
		mocks.submitContactMessage.mockResolvedValue({
			outcome: 'rate_limited',
			retryAfterSeconds: 120
		});
		const request = makeFormRequest(makeFormFields());
		const { event, cookiesSet, setHeaders } = makeEvent(request);
		const result = await submitAction(event);

		expect(result).toMatchObject({
			status: 429,
			data: {
				formError: 'contact.errors.rateLimited',
				retryAfterSeconds: 120
			}
		});
		expect(setHeaders).toHaveBeenCalledWith({ 'Retry-After': '120' });
		expect(cookiesSet).not.toHaveBeenCalled();
	});
});
