import { dev } from '$app/env';
import { CRON_SECRET } from '$app/env/private';
import { postBaseIncomeForAllUsers } from '#lib/server/base-income.js';
import { error, json, type RequestHandler } from '@sveltejs/kit';
import { timingSafeEqual } from 'node:crypto';

const isAuthorized = (request: Request): boolean => {
	if (!CRON_SECRET) return false;

	const header = request.headers.get('authorization') ?? '';
	const expected = `Bearer ${CRON_SECRET}`;
	const actualBytes = Buffer.from(header);
	const expectedBytes = Buffer.from(expected);

	return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
};

export const GET: RequestHandler = async ({ request }) => {
	if (!dev && !isAuthorized(request)) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(401, 'Unauthorized');
	}

	const posted = await postBaseIncomeForAllUsers();
	return json({ posted });
};
