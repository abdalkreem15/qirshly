import { describe, expect, it, vi } from 'vitest';
import {
	RESEND_EMAIL_ENDPOINT,
	buildContactEmailRequest,
	buildContactVerificationEmailRequest,
	parseContactEmailConfig,
	parseContactEmailSenderConfig,
	sendContactEmail,
	sendContactVerificationEmail,
	type ContactEmailConfig,
	type ContactEmailMessage,
	type ContactEmailSenderConfig,
	type ContactVerificationEmailMessage
} from './contact-email.js';

const config: ContactEmailConfig = {
	apiKey: 're_test_key',
	from: 'qirshly <contact@example.com>',
	to: ['developer@example.com', 'backup@example.com'],
	endpoint: RESEND_EMAIL_ENDPOINT
};

const message: ContactEmailMessage = {
	id: '5f178bc2-95d4-4e40-9378-123456789abc',
	category: 'bug_report',
	message: 'The dashboard fails to load.\nIt happens after sign-in.',
	replyEmail: 'person@example.com',
	replyEmailVerified: true,
	userId: '8dc5f7de-2f9f-43c8-b7e5-abcdefabcdef'
};

describe('parseContactEmailConfig', () => {
	it('is disabled when all Resend settings are empty', () => {
		expect(parseContactEmailConfig({})).toEqual({ status: 'disabled' });
		expect(parseContactEmailConfig({ apiKey: ' ', from: '', to: '' })).toEqual({
			status: 'disabled'
		});
	});

	it('rejects partial configurations without exposing values', () => {
		const result = parseContactEmailConfig({ apiKey: 're_secret_value' });
		expect(result.status).toBe('invalid');
		if (result.status === 'invalid') {
			expect(result.message).toContain('RESEND_API_KEY');
			expect(result.message).not.toContain('re_secret_value');
		}
	});

	it('validates sender and recipient addresses', () => {
		expect(
			parseContactEmailConfig({
				apiKey: 're_test',
				from: 'qirshly <contact@example.com>',
				to: 'one@example.com, two@example.com'
			})
		).toMatchObject({
			status: 'configured',
			config: { to: ['one@example.com', 'two@example.com'] }
		});

		for (const input of [
			{ apiKey: 're_test', from: 'not-an-email', to: 'to@example.com' },
			{ apiKey: 're_test', from: 'from@example.com', to: 'to@example.com, bad' },
			{ apiKey: 're_test', from: 'from@example.com\r\nBcc: x@y.z', to: 'to@example.com' }
		]) {
			expect(parseContactEmailConfig(input).status).toBe('invalid');
		}
	});
});

describe('parseContactEmailSenderConfig', () => {
	it('is disabled when sender settings are empty', () => {
		expect(parseContactEmailSenderConfig({})).toEqual({ status: 'disabled' });
	});

	it('requires both the API key and sender address', () => {
		const result = parseContactEmailSenderConfig({ apiKey: 're_secret_value' });
		expect(result.status).toBe('invalid');
		if (result.status === 'invalid') {
			expect(result.message).not.toContain('re_secret_value');
		}
	});

	it('accepts a verified sender format without requiring recipients', () => {
		expect(
			parseContactEmailSenderConfig({
				apiKey: 're_test',
				from: 'qirshly <contact@example.com>'
			})
		).toEqual({
			status: 'configured',
			config: {
				apiKey: 're_test',
				from: 'qirshly <contact@example.com>',
				endpoint: RESEND_EMAIL_ENDPOINT
			}
		});
	});
});

describe('buildContactEmailRequest', () => {
	it('uses fixed headers and an idempotency key based on the message ID', () => {
		const request = buildContactEmailRequest(config, message);

		expect(request.headers).toMatchObject({
			Authorization: 'Bearer re_test_key',
			'Content-Type': 'application/json',
			'Idempotency-Key': `contact-${message.id}`
		});
		expect(request.body).toMatchObject({
			from: config.from,
			to: config.to,
			subject: '[qirshly] Bug report',
			reply_to: 'person@example.com'
		});
		expect(String(request.body.text)).toContain('The dashboard fails to load.');
		expect(String(request.body.text)).toContain('Signed-in submission: yes');
	});

	it('omits reply_to when the submitter did not provide an email', () => {
		const request = buildContactEmailRequest(config, { ...message, replyEmail: null });
		expect(request.body).not.toHaveProperty('reply_to');
		expect(String(request.body.text)).toContain('Reply email: Not provided');
	});

	it('never uses an unverified email as reply_to', () => {
		const request = buildContactEmailRequest(config, {
			...message,
			replyEmailVerified: false
		});
		expect(request.body).not.toHaveProperty('reply_to');
		expect(String(request.body.text)).toContain('unverified, not used for replies');
	});
});

describe('sendContactEmail', () => {
	it('posts the request to Resend and reports success', async () => {
		const fetchMock = vi.fn<typeof fetch>(() =>
			Promise.resolve(new Response(JSON.stringify({ id: 'email-id' }), { status: 200 }))
		);

		await expect(sendContactEmail(config, message, fetchMock)).resolves.toEqual({ ok: true });

		expect(fetchMock).toHaveBeenCalledTimes(1);
		const call = fetchMock.mock.calls[0];
		expect(call).toBeDefined();
		if (!call) return;
		const [url, options] = call;
		expect(url).toBe(RESEND_EMAIL_ENDPOINT);
		expect(options?.method).toBe('POST');
		const body = options?.body;
		expect(typeof body).toBe('string');
		if (typeof body !== 'string') return;
		expect(JSON.parse(body)).toMatchObject({
			subject: '[qirshly] Bug report',
			reply_to: 'person@example.com'
		});
	});

	it('records only a safe status code for provider failures', async () => {
		const mocked = vi.fn<typeof fetch>(() =>
			Promise.resolve(new Response('sensitive provider details', { status: 503 }))
		);

		const result = await sendContactEmail(config, message, mocked);
		expect(result).toEqual({ ok: false, errorCode: 'http_503' });
	});

	it('distinguishes timeouts from other network failures', async () => {
		const timeoutFetch = vi.fn<typeof fetch>(() =>
			Promise.reject(new DOMException('The operation timed out.', 'TimeoutError'))
		);
		const networkFetch = vi.fn<typeof fetch>(() => Promise.reject(new TypeError('fetch failed')));

		await expect(sendContactEmail(config, message, timeoutFetch)).resolves.toEqual({
			ok: false,
			errorCode: 'timeout'
		});
		await expect(sendContactEmail(config, message, networkFetch)).resolves.toEqual({
			ok: false,
			errorCode: 'network_error'
		});
	});
});

const senderConfig: ContactEmailSenderConfig = {
	apiKey: 're_test_key',
	from: 'qirshly <contact@example.com>',
	endpoint: RESEND_EMAIL_ENDPOINT
};

const verificationMessage: ContactVerificationEmailMessage = {
	to: 'person@example.com',
	verifyUrl: 'https://qirshly.example/contact/verify?token=test-token',
	expiresMinutes: 30
};

describe('buildContactVerificationEmailRequest', () => {
	it('addresses only the recipient and includes the verification link', () => {
		const request = buildContactVerificationEmailRequest(senderConfig, verificationMessage);
		expect(request.headers).toEqual({
			Authorization: 'Bearer re_test_key',
			'Content-Type': 'application/json'
		});
		expect(request.body).toMatchObject({
			from: senderConfig.from,
			to: ['person@example.com'],
			subject: 'Verify your reply email for qirshly'
		});
		expect(String(request.body.text)).toContain(verificationMessage.verifyUrl);
		expect(String(request.body.text)).toContain('30 minutes');
		expect(request.body).not.toHaveProperty('reply_to');
	});
});

describe('sendContactVerificationEmail', () => {
	it('posts the verification email to Resend', async () => {
		const fetchMock = vi.fn<typeof fetch>(() =>
			Promise.resolve(new Response(JSON.stringify({ id: 'email-id' }), { status: 200 }))
		);

		await expect(
			sendContactVerificationEmail(senderConfig, verificationMessage, fetchMock)
		).resolves.toEqual({ ok: true });

		const call = fetchMock.mock.calls[0];
		expect(call).toBeDefined();
		if (!call) return;
		expect(call[0]).toBe(RESEND_EMAIL_ENDPOINT);
		expect(call[1]?.method).toBe('POST');
	});

	it('maps provider failures to safe status codes', async () => {
		const fetchMock = vi.fn<typeof fetch>(() =>
			Promise.resolve(new Response('provider details', { status: 500 }))
		);
		await expect(
			sendContactVerificationEmail(senderConfig, verificationMessage, fetchMock)
		).resolves.toEqual({ ok: false, errorCode: 'http_500' });
	});
});
