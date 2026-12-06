import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { getSessionUserId, getUserById } from '#lib/server/db/auth.js';

export const load: LayoutServerLoad = async ({ cookies, url }) => {
	const userId = getSessionUserId(cookies);
	let user = null;

	if (userId) {
		user = await getUserById(userId);
		if (!user) {
			cookies.delete('qirshly_session', { path: '/' });
		}
	}

	const isAuthRoute = url.pathname === '/sign-in' || url.pathname === '/sign-up';

	if (!user && !isAuthRoute) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	if (user && isAuthRoute) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}

	return {
		user: user ? { name: user.name } : null,
		pathname: url.pathname
	};
};
