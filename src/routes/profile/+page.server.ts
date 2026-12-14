import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { and, eq, or, sql } from 'drizzle-orm';
import { isUniqueViolation } from '#lib/server/db/errors.js';
import { clearSessionCookie, verifyPassword } from '#lib/server/db/auth.js';
import { checkAuthRateLimit } from '#lib/server/auth-rate-limit.js';
import { markBaseIncomePostedIfPassed } from '#lib/server/base-income.js';
import { isValidTimeZone } from '#lib/date.js';
import {
	MAX_FINANCIAL_AMOUNT,
	MAX_NAME_LENGTH,
	MAX_PASSWORD_LENGTH,
	isValidEmail,
	normalizeEmail,
	readFormData
} from '#lib/server/input-validation.js';

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

export const load: ServerLoad = ({ locals }: { locals: App.Locals }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}
	return {
		user: {
			name: locals.user.name,
			email: locals.user.email,
			baseIncome: locals.user.baseIncome,
			monthlyIncomeDay: locals.user.monthlyIncomeDay,
			timezone: locals.user.timezone
		}
	};
};

export const actions = {
	updateProfile: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			// eslint-disable-next-line @typescript-eslint/only-throw-error
			throw redirect(303, '/sign-in');
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const name = getFormString(data, 'name').trim();
		const email = normalizeEmail(getFormString(data, 'email'));
		const baseIncome = Number(data.get('baseIncome'));
		const monthlyIncomeDay = Number(data.get('monthlyIncomeDay'));
		const timezone = getFormString(data, 'timezone').trim();

		if (name.length < 2 || name.length > MAX_NAME_LENGTH) {
			return fail(400, {
				error: `Name must be between 2 and ${MAX_NAME_LENGTH} characters.`,
				name,
				email,
				baseIncome,
				monthlyIncomeDay: locals.user.monthlyIncomeDay
			});
		}
		if (!isValidEmail(email)) {
			return fail(400, {
				error: 'Please provide a valid email address.',
				name,
				email,
				baseIncome,
				monthlyIncomeDay: locals.user.monthlyIncomeDay
			});
		}
		if (!Number.isFinite(baseIncome) || baseIncome < 0 || baseIncome > MAX_FINANCIAL_AMOUNT) {
			return fail(400, {
				error: 'Base income must be a positive number.',
				name,
				email,
				baseIncome,
				monthlyIncomeDay: locals.user.monthlyIncomeDay
			});
		}
		if (!Number.isInteger(monthlyIncomeDay) || monthlyIncomeDay < 1 || monthlyIncomeDay > 31) {
			return fail(400, {
				error: 'Monthly income day must be between 1 and 31.',
				name,
				email,
				baseIncome,
				monthlyIncomeDay: locals.user.monthlyIncomeDay
			});
		}
		if (!isValidTimeZone(timezone)) {
			return fail(400, {
				error: 'Please choose a valid timezone.',
				name,
				email,
				baseIncome,
				monthlyIncomeDay
			});
		}

		const [conflict] = await db
			.select({ id: users.id })
			.from(users)
			.where(
				and(
					sql`${users.id} <> ${locals.user.id}`,
					or(sql`lower(${users.name}) = lower(${name})`, sql`lower(${users.email}) = ${email}`)
				)
			);
		if (conflict) {
			// Generic message: don't reveal whether the name or email is taken.
			return fail(400, {
				error: 'That name or email is already in use.',
				name,
				email,
				baseIncome,
				monthlyIncomeDay: locals.user.monthlyIncomeDay
			});
		}

		try {
			await db
				.update(users)
				.set({ name, email, baseIncome, monthlyIncomeDay, timezone })
				.where(eq(users.id, locals.user.id));
		} catch (error) {
			if (isUniqueViolation(error)) {
				return fail(400, {
					error: 'That name or email is already in use.',
					name,
					email,
					baseIncome,
					monthlyIncomeDay: locals.user.monthlyIncomeDay
				});
			}
			throw error;
		}

		// When base income is first enabled after this month's payday, don't
		// post it retroactively. The user can add that income manually.
		if (locals.user.baseIncome <= 0 && baseIncome > 0) {
			await markBaseIncomePostedIfPassed(
				{
					userId: locals.user.id,
					baseIncome,
					monthlyIncomeDay
				},
				timezone
			);
		}

		return {
			success: true,
			name,
			email,
			baseIncome,
			monthlyIncomeDay,
			timezone
		};
	},

	deleteAccount: async ({ request, locals, cookies, getClientAddress }: RequestEvent) => {
		if (!locals.user) {
			// Already deleted (or signed out): treat a repeated deletion as done.
			// eslint-disable-next-line @typescript-eslint/only-throw-error
			throw redirect(303, '/sign-in?deleted=1');
		}

		const data = await readFormData(request);
		if (!data) {
			return fail(413, { scope: 'deleteAccount', error: 'Request body is too large.' });
		}

		const password = getFormString(data, 'password');
		if (!password || password.length > MAX_PASSWORD_LENGTH) {
			return fail(400, {
				scope: 'deleteAccount',
				error: 'Enter your password to delete your account.'
			});
		}

		const rateLimit = await checkAuthRateLimit('delete-account', getClientAddress());
		if (!rateLimit.allowed) {
			return fail(429, {
				scope: 'deleteAccount',
				error: 'Too many attempts. Please try again later.'
			});
		}

		if (!verifyPassword(password, locals.user.passwordHash)) {
			return fail(400, { scope: 'deleteAccount', error: 'Incorrect password.' });
		}

		// Every user-owned table declares ON DELETE CASCADE, so this single
		// statement removes transactions, receipts, budgets, savings goals,
		// recurring schedules, base-income postings, and sessions atomically.
		await db.delete(users).where(eq(users.id, locals.user.id));
		await clearSessionCookie(cookies);

		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in?deleted=1');
	}
};
