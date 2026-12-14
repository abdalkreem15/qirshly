import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { verifyPassword, createSessionCookie, DUMMY_PASSWORD_HASH } from '#lib/server/db/auth.js';
import {
	checkAuthRateLimit,
	reserveSignInAttempt,
	clearAuthRateLimit,
	clearSignInAccountFailures
} from '#lib/server/auth-rate-limit.js';
import {
	MAX_NAME_LENGTH,
	MAX_PASSWORD_LENGTH,
	readFormData
} from '#lib/server/input-validation.js';

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

export const load: ServerLoad = ({ locals, url }: { locals: App.Locals; url: URL }) => {
	if (locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}
	return { deleted: url.searchParams.get('deleted') === '1' };
};

export const actions = {
	signin: async (event: RequestEvent) => {
		const { request, cookies } = event;
		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const name = getFormString(data, 'name').trim();
		const password = getFormString(data, 'password');

		if (
			!name ||
			name.length > MAX_NAME_LENGTH ||
			!password ||
			password.length > MAX_PASSWORD_LENGTH
		) {
			return fail(400, {
				error: 'Please provide valid name and password values.',
				name
			});
		}

		const clientAddress = event.getClientAddress();
		const rateLimit = await checkAuthRateLimit('sign-in', clientAddress);
		if (!rateLimit.allowed) {
			event.setHeaders({ 'Retry-After': String(rateLimit.retryAfterSeconds) });
			return fail(429, {
				error: 'Too many authentication attempts. Please try again later.',
				name
			});
		}

		const accountName = name.toLowerCase();
		const accountRateLimit = await reserveSignInAttempt(accountName, clientAddress);
		if (!accountRateLimit.allowed) {
			event.setHeaders({ 'Retry-After': String(accountRateLimit.retryAfterSeconds) });
			return fail(429, {
				error: 'Too many authentication attempts. Please try again later.',
				name
			});
		}

		const [user] = await db
			.select({
				id: users.id,
				passwordHash: users.passwordHash
			})
			.from(users)
			.where(sql`lower(${users.name}) = ${accountName}`);

		const passwordValid = verifyPassword(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

		if (!user || !passwordValid) {
			return fail(401, {
				error: 'Invalid name or password.',
				name
			});
		}

		await clearSignInAccountFailures(accountName, clientAddress);
		// Do not let successful logins consume the shared-IP attempt budget, so
		// users behind NAT/university/office IPs are not locked out together.
		await clearAuthRateLimit('sign-in', clientAddress);
		await createSessionCookie(cookies, user.id);

		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}
};
