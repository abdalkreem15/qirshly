import type { RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { SESSION_COOKIE_NAME, getSessionUserId, clearSessionCookie } from '#lib/server/db/auth.js';

type Handle = (input: {
	event: RequestEvent;
	resolve: (
		event: RequestEvent,
		opts?: { transformPageRoute?: (route: string) => string }
	) => Promise<Response>;
}) => Promise<Response> | Response;

export const handle: Handle = async ({ event, resolve }) => {
	const userId = await getSessionUserId(event.cookies);

	if (userId) {
		const [user] = await db.select().from(users).where(eq(users.id, userId));

		if (user) {
			event.locals.user = user;
		} else {
			await clearSessionCookie(event.cookies);
			event.locals.user = null;
		}
	} else {
		if (event.cookies.get(SESSION_COOKIE_NAME)) {
			await clearSessionCookie(event.cookies);
		}
		event.locals.user = null;
	}

	return resolve(event);
};
