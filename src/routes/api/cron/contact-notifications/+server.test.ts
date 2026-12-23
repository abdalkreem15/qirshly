import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	cleanupExpiredContactMessages: vi.fn(),
	cleanupExpiredContactUploads: vi.fn(),
	retryContactNotifications: vi.fn()
}));

vi.mock('$app/env', () => ({ dev: false }));

vi.mock('$app/env/private', () => ({
	CRON_SECRET: 'cron-secret',
	CONTACT_MESSAGE_RETENTION_DAYS: 7
}));

vi.mock('#lib/server/contact-notification.js', () => ({
	retryContactNotifications: mocks.retryContactNotifications
}));

vi.mock('#lib/server/contact-retention.js', () => ({
	cleanupExpiredContactMessages: mocks.cleanupExpiredContactMessages
}));

vi.mock('#lib/server/contact-upload.js', () => ({
	cleanupExpiredContactUploads: mocks.cleanupExpiredContactUploads
}));

import { GET } from './+server.js';

const endpoint = 'https://qirshly.test/api/cron/contact-notifications';

const makeEvent = (authorization?: string) =>
	({
		request: new Request(endpoint, {
			headers: authorization ? { authorization } : {}
		}),
		url: new URL(endpoint)
	}) as unknown as Parameters<typeof GET>[0];

describe('contact notification cron endpoint', () => {
	beforeEach(() => {
		mocks.cleanupExpiredContactMessages.mockReset();
		mocks.cleanupExpiredContactUploads.mockReset();
		mocks.retryContactNotifications.mockReset();
		mocks.cleanupExpiredContactMessages.mockResolvedValue(3);
		mocks.cleanupExpiredContactUploads.mockResolvedValue(2);
		mocks.retryContactNotifications.mockResolvedValue({
			configured: true,
			claimed: 1,
			sent: 1,
			failed: 0,
			errors: 0
		});
	});

	it('requires the cron bearer token outside development', async () => {
		await expect(GET(makeEvent())).rejects.toMatchObject({ status: 401 });
		await expect(GET(makeEvent('Bearer wrong'))).rejects.toMatchObject({ status: 401 });
		expect(mocks.retryContactNotifications).not.toHaveBeenCalled();
		expect(mocks.cleanupExpiredContactMessages).not.toHaveBeenCalled();
	});

	it('cleans up old messages and uploads before retrying notifications', async () => {
		const response = await GET(makeEvent('Bearer cron-secret'));

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			configured: true,
			claimed: 1,
			sent: 1,
			failed: 0,
			errors: 0,
			cleanedUploads: 2,
			cleanedMessages: 3
		});
		expect(mocks.cleanupExpiredContactMessages).toHaveBeenCalledWith(7);
		expect(mocks.retryContactNotifications).toHaveBeenCalledWith(10, null);
	});

	it('keeps notifying even when cleanup fails', async () => {
		mocks.cleanupExpiredContactMessages.mockRejectedValue(new Error('cleanup failed'));
		const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);

		try {
			const response = await GET(makeEvent('Bearer cron-secret'));
			expect(response.status).toBe(200);
			expect(await response.json()).toMatchObject({
				cleanedMessages: 0,
				cleanedUploads: 2,
				claimed: 1,
				sent: 1
			});
			expect(consoleError).toHaveBeenCalledWith('Expired contact message cleanup failed.', {
				errorName: 'Error'
			});
		} finally {
			consoleError.mockRestore();
		}
	});
});
