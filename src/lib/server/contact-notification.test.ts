import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContactEmailConfig, ContactEmailMessage } from './contact-email.js';
import { IMAGE_FIXTURES } from './test-image-fixtures.js';

const mocks = vi.hoisted(() => {
	const state = {
		events: [] as string[],
		attachmentRows: [] as Array<{
			mimeType: string;
			byteSize: number;
			data: string;
		}>,
		attachmentError: null as Error | null,
		claimRows: [] as Array<{
			id: string;
			claim_token: string;
			category: string;
			message: string;
			reply_email: string | null;
			user_id: string | null;
			attempts: number;
		}>,
		completeResult: true
	};

	const queryText = (query: unknown): string => {
		const chunks =
			query && typeof query === 'object' && 'queryChunks' in query
				? (
						query as {
							queryChunks: Array<string | number | { value?: unknown }>;
						}
					).queryChunks
				: [];
		return chunks
			.map((chunk) => {
				if (typeof chunk === 'string' || typeof chunk === 'number') return String(chunk);
				if (chunk && typeof chunk === 'object' && Array.isArray(chunk.value)) {
					return chunk.value.join('');
				}
				if (chunk && typeof chunk === 'object' && 'value' in chunk) {
					return String(chunk.value);
				}
				return '';
			})
			.join('');
	};

	const execute = vi.fn((query: unknown) => {
		const text = queryText(query);
		if (text.includes('claim_contact_notifications')) {
			state.events.push('claim');
			return Promise.resolve({ rows: state.claimRows });
		}
		if (text.includes('complete_contact_notification')) {
			state.events.push(`complete:${text}`);
			return Promise.resolve({ rows: [{ completed: state.completeResult }] });
		}
		return Promise.reject(new Error(`Unexpected database query: ${text}`));
	});

	const select = vi.fn(() => ({
		from: () => ({
			where: () => ({
				limit: () => {
					state.events.push('load_attachment');
					if (state.attachmentError) return Promise.reject(state.attachmentError);
					return Promise.resolve(state.attachmentRows);
				}
			})
		})
	}));

	const sendContactEmail = vi.fn<
		(
			config: ContactEmailConfig,
			entry: ContactEmailMessage
		) => Promise<
			| { ok: true }
			| {
					ok: false;
					errorCode: 'timeout' | 'network_error' | 'invalid_response' | `http_${number}`;
			  }
		>
	>();

	return { state, execute, select, sendContactEmail, queryText };
});

vi.mock('$app/env/private', () => ({
	RESEND_API_KEY: 're_test_key',
	CONTACT_EMAIL_FROM: 'qirshly <contact@example.com>',
	CONTACT_EMAIL_TO: 'developer@example.com',
	CONTACT_ADMIN_EMAILS: ''
}));

vi.mock('#lib/server/db/index.js', () => ({
	db: {
		execute: mocks.execute,
		select: mocks.select
	}
}));

vi.mock('#lib/server/contact-email.js', async (importOriginal) => {
	const actual = await importOriginal<typeof import('./contact-email.js')>();
	return {
		...actual,
		sendContactEmail: mocks.sendContactEmail
	};
});

import {
	getContactNotificationConfig,
	processContactNotification,
	retryContactNotifications
} from './contact-notification.js';

const config: ContactEmailConfig = {
	apiKey: 're_test_key',
	from: 'qirshly <contact@example.com>',
	to: ['developer@example.com'],
	endpoint: 'https://api.resend.com/emails'
};

const claimedMessage = {
	id: '5f178bc2-95d4-4e40-9378-123456789abc',
	claim_token: '8dc5f7de-2f9f-43c8-b7e5-abcdefabcdef',
	category: 'bug_report',
	message: 'The dashboard fails to load.',
	reply_email: 'person@example.com',
	user_id: null,
	attempts: 1
};

const pngFixture = IMAGE_FIXTURES['image/png'];
const attachment = {
	mimeType: 'image/png',
	byteSize: pngFixture.bytes.byteLength,
	data: Buffer.from(pngFixture.bytes).toString('base64')
};

describe('contact notification delivery', () => {
	beforeEach(() => {
		mocks.state.events = [];
		mocks.state.attachmentRows = [];
		mocks.state.attachmentError = null;
		mocks.state.claimRows = [];
		mocks.state.completeResult = true;
		mocks.execute.mockClear();
		mocks.select.mockClear();
		mocks.sendContactEmail.mockReset();
	});

	it('reads the configured Resend settings without exposing partial values', () => {
		expect(getContactNotificationConfig()).toEqual(config);
	});

	it('claims first, loads the server-stored attachment, and marks sent after acceptance', async () => {
		const messageId = '11111111-2222-4333-8444-555555555555';
		mocks.state.claimRows = [{ ...claimedMessage, id: messageId }];
		mocks.state.attachmentRows = [attachment];
		mocks.sendContactEmail.mockImplementation(() => {
			mocks.state.events.push('send');
			return Promise.resolve({ ok: true });
		});

		await expect(processContactNotification(messageId, config)).resolves.toBe('sent');

		const sendEntry = mocks.sendContactEmail.mock.calls[0]?.[1];
		expect(sendEntry).toEqual({
			id: messageId,
			category: 'bug_report',
			message: claimedMessage.message,
			replyEmail: claimedMessage.reply_email,
			userId: null,
			attachment
		});
		expect(sendEntry).not.toHaveProperty('fileName');

		const eventOrder = mocks.state.events.map((event) =>
			event.startsWith('complete:') ? 'complete' : event
		);
		expect(eventOrder).toEqual(['claim', 'load_attachment', 'send', 'complete']);
		const completion = mocks.state.events.find((event) => event.startsWith('complete:'));
		expect(completion).toContain('sent');
	});

	it('does not load an attachment or send when the notification cannot be claimed', async () => {
		mocks.state.claimRows = [];
		await expect(
			processContactNotification('11111111-2222-4333-8444-555555555555', config)
		).resolves.toBe('not_claimed');
		expect(mocks.select).not.toHaveBeenCalled();
		expect(mocks.sendContactEmail).not.toHaveBeenCalled();
		expect(mocks.execute).toHaveBeenCalledTimes(1);
	});

	it('marks failed with a safe provider error and keeps the attachment retryable', async () => {
		mocks.state.claimRows = [{ ...claimedMessage }];
		mocks.state.attachmentRows = [attachment];
		mocks.sendContactEmail.mockResolvedValue({ ok: false, errorCode: 'http_503' });

		await expect(processContactNotification(claimedMessage.id, config)).resolves.toBe('failed');

		expect(mocks.sendContactEmail).toHaveBeenCalledWith(
			config,
			expect.objectContaining({ attachment })
		);
		const completion = mocks.state.events.find((event) => event.startsWith('complete:'));
		expect(completion).toContain('failed');
		expect(completion).toContain('http_503');
	});

	it('fails without sending when stored attachment data is invalid', async () => {
		mocks.state.claimRows = [{ ...claimedMessage }];
		mocks.state.attachmentRows = [{ ...attachment, mimeType: 'image/svg+xml' }];

		await expect(processContactNotification(claimedMessage.id, config)).resolves.toBe('failed');
		expect(mocks.sendContactEmail).not.toHaveBeenCalled();
		let completion = mocks.state.events.find((event) => event.startsWith('complete:'));
		expect(completion).toContain('attachment_unavailable');

		mocks.state.events = [];
		mocks.state.attachmentRows = [{ ...attachment, data: 'YWJjZGVm' }];
		await expect(processContactNotification(claimedMessage.id, config)).resolves.toBe('failed');
		expect(mocks.sendContactEmail).not.toHaveBeenCalled();
		completion = mocks.state.events.find((event) => event.startsWith('complete:'));
		expect(completion).toContain('attachment_unavailable');

		mocks.state.events = [];
		mocks.state.attachmentRows = [{ ...attachment, byteSize: attachment.byteSize + 1 }];
		await expect(processContactNotification(claimedMessage.id, config)).resolves.toBe('failed');
		expect(mocks.sendContactEmail).not.toHaveBeenCalled();
		completion = mocks.state.events.find((event) => event.startsWith('complete:'));
		expect(completion).toContain('attachment_unavailable');
	});

	it('fails without sending when loading the attachment throws', async () => {
		mocks.state.claimRows = [{ ...claimedMessage }];
		mocks.state.attachmentError = new Error('database unavailable');

		await expect(processContactNotification(claimedMessage.id, config)).resolves.toBe('failed');
		expect(mocks.sendContactEmail).not.toHaveBeenCalled();
		const completion = mocks.state.events.find((event) => event.startsWith('complete:'));
		expect(completion).toContain('attachment_unavailable');
	});

	it('sends unattached notifications when no attachment row exists', async () => {
		mocks.state.claimRows = [{ ...claimedMessage }];
		mocks.state.attachmentRows = [];
		mocks.sendContactEmail.mockResolvedValue({ ok: true });

		await expect(processContactNotification(claimedMessage.id, config)).resolves.toBe('sent');
		expect(mocks.sendContactEmail.mock.calls[0]?.[1].attachment).toBe(null);
	});

	it('retries claimed notifications and reports sent, failed, and error counts', async () => {
		mocks.state.claimRows = [
			{ ...claimedMessage, id: '11111111-2222-4333-8444-555555555551' },
			{ ...claimedMessage, id: '11111111-2222-4333-8444-555555555552' },
			{ ...claimedMessage, id: '11111111-2222-4333-8444-555555555553' }
		];
		mocks.state.attachmentRows = [attachment];
		mocks.sendContactEmail.mockImplementation((_config, entry) => {
			if (entry.id.endsWith('551')) return Promise.resolve({ ok: true });
			if (entry.id.endsWith('552')) {
				return Promise.resolve({ ok: false, errorCode: 'http_500' });
			}
			return Promise.reject(new Error('unexpected send failure'));
		});

		await expect(retryContactNotifications(3)).resolves.toEqual({
			configured: true,
			claimed: 3,
			sent: 1,
			failed: 1,
			errors: 1
		});
		expect(mocks.sendContactEmail).toHaveBeenCalledTimes(3);
	});
});
