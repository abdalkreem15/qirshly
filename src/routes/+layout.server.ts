import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
	const user = locals.user;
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
