import { dev } from '$app/env';
import { CONTACT_MESSAGE_RETENTION_DAYS, CRON_SECRET } from '$app/env/private';
import { retryContactNotifications } from '#lib/server/contact-notification.js';
import { cleanupExpiredContactMessages } from '#lib/server/contact-retention.js';
import { cleanupExpiredContactUploads } from '#lib/server/contact-upload.js';
import { isCronRequestAuthorized } from '#lib/server/cron-auth.js';
import { isValidUuid } from '#lib/server/input-validation.js';
import { error, json, type RequestHandler } from '@sveltejs/kit';

const DEFAULT_RETRY_LIMIT = 10;
const MAX_RETRY_LIMIT = 50;

export const GET: RequestHandler = async ({ request, url }) => {
	if (!dev && !isCronRequestAuthorized(request, CRON_SECRET)) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(401, 'Unauthorized');
	}

	const limitParam = url.searchParams.get('limit');
	let limit = DEFAULT_RETRY_LIMIT;
	if (limitParam !== null) {
		if (!/^\d+$/.test(limitParam)) {
			return json({ error: 'invalid_limit' }, { status: 400 });
		}
		limit = Number(limitParam);
		if (limit < 1 || limit > MAX_RETRY_LIMIT) {
			return json({ error: 'invalid_limit' }, { status: 400 });
		}
	}

	const messageIdParam = url.searchParams.get('messageId');
	let messageId: string | null = null;
	if (messageIdParam !== null) {
		if (!isValidUuid(messageIdParam)) {
			return json({ error: 'invalid_message_id' }, { status: 400 });
		}
		messageId = messageIdParam.toLowerCase();
	}

	try {
		const cleanedUploads = await cleanupExpiredContactUploads().catch((caught) => {
			console.error('Expired contact upload cleanup failed.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			return 0;
		});
		const cleanedMessages = await cleanupExpiredContactMessages(
			CONTACT_MESSAGE_RETENTION_DAYS
		).catch((caught) => {
			console.error('Expired contact message cleanup failed.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			return 0;
		});
		const result = await retryContactNotifications(limit, messageId);
		return json({ ...result, cleanedUploads, cleanedMessages });
	} catch (caught) {
		console.error('Contact notification retry batch failed.', {
			errorName: caught instanceof Error ? caught.name : 'unknown'
		});
		return json({ error: 'notification_retry_failed' }, { status: 500 });
	}
};
