import { dev } from '$app/env';
import { CRON_SECRET } from '$app/env/private';
import { postBaseIncomeForAllUsers } from '#lib/server/base-income.js';
import { isCronRequestAuthorized } from '#lib/server/cron-auth.js';
import { error, json, type RequestHandler } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ request }) => {
	if (!dev && !isCronRequestAuthorized(request, CRON_SECRET)) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(401, 'Unauthorized');
	}

	const posted = await postBaseIncomeForAllUsers();
	return json({ posted });
};
