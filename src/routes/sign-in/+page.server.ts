import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { verifyPassword, createSessionCookie } from '#lib/server/db/auth.js';

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

export const load: ServerLoad = ({ locals }: { locals: App.Locals }) => {
	if (locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}
	return {};
};

export const actions = {
	signin: async ({ request, cookies }: RequestEvent) => {
		const data = await request.formData();
		const name = getFormString(data, 'name').trim();
		const password = getFormString(data, 'password');

		if (!name || !password) {
			return fail(400, {
				error: 'Please provide both name and password.',
				name
			});
		}

		const [user] = await db
			.select({
				id: users.id,
				passwordHash: users.passwordHash
			})
			.from(users)
			.where(eq(users.name, name));

		if (!user || !verifyPassword(password, user.passwordHash)) {
			return fail(401, {
				error: 'Invalid name or password.',
				name
			});
		}

		createSessionCookie(cookies, user.id);

		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}
};