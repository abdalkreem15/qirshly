import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { db } from '#lib/server/db/index.js';
import { users } from '#lib/server/db/schema.js';
import { hashPassword, createSessionCookie } from '#lib/server/db/auth.js';
import { sql } from 'drizzle-orm';
import { checkAuthRateLimit } from '#lib/server/auth-rate-limit.js';
import { isUniqueViolation } from '#lib/server/db/errors.js';
import {
	MAX_FINANCIAL_AMOUNT,
	MAX_NAME_LENGTH,
	getPasswordPolicyError,
	isValidEmail,
	normalizeEmail,
	readFormData
} from '#lib/server/input-validation.js';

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
	signup: async (event: RequestEvent) => {
		const { request, cookies } = event;
		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const name = getFormString(data, 'name').trim();
		const email = normalizeEmail(getFormString(data, 'email'));
		const password = getFormString(data, 'password');
		const baseIncomeValue = getFormString(data, 'baseIncome');
		const baseIncome = Number(baseIncomeValue);
		const monthlyIncomeDay = Number(data.get('monthlyIncomeDay'));

		if (name.length < 2 || name.length > MAX_NAME_LENGTH) {
			return fail(400, {
				error: `Name must be between 2 and ${MAX_NAME_LENGTH} characters.`,
				name,
				email
			});
		}
		if (!isValidEmail(email)) {
			return fail(400, { error: 'Please provide a valid email address.', name, email });
		}
		const passwordError = getPasswordPolicyError(password);
		if (passwordError) {
			return fail(400, { error: passwordError, name, email });
		}
		if (
			!baseIncomeValue.trim() ||
			!Number.isFinite(baseIncome) ||
			baseIncome < 0 ||
			baseIncome > MAX_FINANCIAL_AMOUNT
		) {
			return fail(400, {
				error: 'Base income must be a non-negative number.',
				name,
				email,
				baseIncome
			});
		}
		if (!Number.isInteger(monthlyIncomeDay) || monthlyIncomeDay < 1 || monthlyIncomeDay > 31) {
			return fail(400, {
				error: 'Monthly income day must be between 1 and 31.',
				name,
				email,
				baseIncome
			});
		}

		const rateLimit = await checkAuthRateLimit('sign-up', event.getClientAddress());
		if (!rateLimit.allowed) {
			event.setHeaders({ 'Retry-After': String(rateLimit.retryAfterSeconds) });
			return fail(429, {
				error: 'Too many authentication attempts. Please try again later.',
				name,
				email
			});
		}

		const [existingByName, existingByEmail] = await Promise.all([
			db
				.select({ id: users.id })
				.from(users)
				.where(sql`lower(${users.name}) = lower(${name})`),
			db
				.select({ id: users.id })
				.from(users)
				.where(sql`lower(${users.email}) = ${email}`)
		]);
		if (existingByName.length > 0 || existingByEmail.length > 0) {
			// Generic message so it does not reveal which field is already registered.
			return fail(400, { error: 'That name or email is already in use.', name, email });
		}

		const createdUserId = await (async (): Promise<string | null> => {
			try {
				const [created] = await db
					.insert(users)
					.values({
						name,
						email,
						passwordHash: hashPassword(password),
						baseIncome,
						monthlyIncomeDay
					})
					.returning({ id: users.id });
				return created.id;
			} catch (error) {
				if (isUniqueViolation(error)) return null;
				throw error;
			}
		})();

		if (!createdUserId) {
			return fail(400, { error: 'That name or email is already in use.', name, email });
		}

		await createSessionCookie(cookies, createdUserId);

		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}
};
