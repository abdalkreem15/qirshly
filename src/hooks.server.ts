import type { RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { getSessionUserId, clearSessionCookie } from '#lib/server/db/auth.js';

type Handle = (input: {
	event: RequestEvent;
	resolve: (
		event: RequestEvent,
		opts?: { transformPageRoute?: (route: string) => string }
	) => Promise<Response>;
}) => Promise<Response> | Response;

export const handle: Handle = async ({ event, resolve }) => {
	const userId = getSessionUserId(event.cookies);

	if (userId) {
		const [user] = await db.select().from(users).where(eq(users.id, userId));

		if (user) {
			event.locals.user = user;
		} else {
			clearSessionCookie(event.cookies);
			event.locals.user = null;
		}
	} else {
		event.locals.user = null;
	}

	return resolve(event);
};
