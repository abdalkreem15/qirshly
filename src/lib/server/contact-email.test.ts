import { describe, expect, it, vi } from 'vitest';
import {
	RESEND_EMAIL_ENDPOINT,
	buildContactEmailRequest,
	parseContactEmailConfig,
	sendContactEmail,
	type ContactEmailConfig,
	type ContactEmailMessage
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
