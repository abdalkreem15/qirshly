import { dev } from '$app/env';
import { CRON_SECRET } from '$app/env/private';
import { retryContactNotifications } from '#lib/server/contact-notification.js';
import { isCronRequestAuthorized } from '#lib/server/cron-auth.js';
import { error, json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ request }) => {
	if (!dev && !isCronRequestAuthorized(request, CRON_SECRET)) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(401, 'Unauthorized');
	}

	try {
		const result = await retryContactNotifications(10);
		return json(result);
	} catch (caught) {
		console.error('Contact notification retry batch failed.', {
			errorName: caught instanceof Error ? caught.name : 'unknown'
		});
		return json({ error: 'notification_retry_failed' }, { status: 500 });
	}
};
