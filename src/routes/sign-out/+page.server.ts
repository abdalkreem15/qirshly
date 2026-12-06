import { redirect, type RequestEvent } from '@sveltejs/kit';
import { clearSessionCookie } from '#lib/server/db/auth.js';

export const actions = {
	signOut: async ({ cookies }: RequestEvent) => {
		await clearSessionCookie(cookies);
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}
};
