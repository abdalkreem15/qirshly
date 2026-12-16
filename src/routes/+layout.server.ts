import { redirect } from '@sveltejs/kit';
import { isLocale, LOCALE_COOKIE_NAME } from '#lib/i18n.js';
import { SIDEBAR_COOKIE_NAME } from '#lib/navigation.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url, cookies }) => {
	const user = locals.user;
	const isAuthRoute = url.pathname === '/sign-in' || url.pathname === '/sign-up';
	const isPublicRoute = url.pathname === '/contact' || url.pathname === '/contact/verify';

	if (!user && !isAuthRoute && !isPublicRoute) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	if (user && isAuthRoute) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}

	const requestedLocale = cookies.get(LOCALE_COOKIE_NAME);

	return {
		user: user ? { name: user.name } : null,
		pathname: url.pathname,
		locale: isLocale(requestedLocale) ? requestedLocale : 'en',
		sidebarCollapsed: cookies.get(SIDEBAR_COOKIE_NAME) === 'collapsed'
	};
};
