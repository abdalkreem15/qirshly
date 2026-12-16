import { dev } from '$app/env';
import type { Handle } from '@sveltejs/kit/hooks';
import { SESSION_COOKIE_NAME, getSessionUser, clearSessionCookie } from '#lib/server/db/auth.js';
import { isLocale, LOCALE_COOKIE_NAME } from '#lib/i18n.js';

export const handle: Handle = async ({ event, resolve }) => {
	const user = await getSessionUser(event.cookies);

	if (user) {
		event.locals.user = user;
	} else {
		if (event.cookies.get(SESSION_COOKIE_NAME)) {
			await clearSessionCookie(event.cookies);
		}
		event.locals.user = null;
	}

	const isContactVerifyRoute = event.url.pathname === '/contact/verify';

	// The Content-Security-Policy, including its per-response nonce, is emitted
	// by SvelteKit from the `csp` option in vite.config.ts. The static headers
	// below are applied to every response, including non-HTML endpoints.
	const headers: Record<string, string> = {
		'X-Content-Type-Options': 'nosniff',
		'X-Frame-Options': 'DENY',
		'Referrer-Policy': isContactVerifyRoute ? 'no-referrer' : 'strict-origin-when-cross-origin',
		'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
		'Cross-Origin-Opener-Policy': 'same-origin'
	};

	if (!dev) {
		headers['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains; preload';
	}

	// Financial pages must never be stored by shared caches or browser history.
	// The verification page carries a link token and is always no-store.
	if (event.locals.user) {
		headers['Cache-Control'] = 'private, no-store';
		headers.Vary = 'Cookie';
	} else if (isContactVerifyRoute) {
		headers['Cache-Control'] = 'no-store';
	}

	event.setHeaders(headers);

	const requestedLocale = event.cookies.get(LOCALE_COOKIE_NAME);
	const locale = isLocale(requestedLocale) ? requestedLocale : 'en';
	const direction = locale === 'ar' ? 'rtl' : 'ltr';

	return resolve(event, {
		transformPageChunk: ({ html }) =>
			html.replace('<html lang="en">', `<html lang="${locale}" dir="${direction}">`)
	});
};
