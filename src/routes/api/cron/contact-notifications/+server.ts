import { dev } from '$app/env';
import { CRON_SECRET } from '$app/env/private';
import { cleanupContactEmailVerifications } from '#lib/server/contact-email-verification.js';
import { retryContactNotifications } from '#lib/server/contact-notification.js';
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

	try {
		await cleanupContactEmailVerifications();
	} catch (caught) {
		console.error('Expired contact verification cleanup failed.', {
			errorName: caught instanceof Error ? caught.name : 'unknown'
		});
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
		const result = await retryContactNotifications(limit, messageId);
		return json(result);
	} catch (caught) {
		console.error('Contact notification retry batch failed.', {
			errorName: caught instanceof Error ? caught.name : 'unknown'
		});
		return json({ error: 'notification_retry_failed' }, { status: 500 });
	}
};
