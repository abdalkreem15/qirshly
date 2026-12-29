import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { db } from '#lib/server/db/index.js';
import { transactions, users } from '#lib/server/db/schema.js';
import { hashPassword, createSessionCookie } from '#lib/server/db/auth.js';
import { sql } from 'drizzle-orm';
import { checkAuthRateLimit } from '#lib/server/auth-rate-limit.js';
import { isUniqueViolation } from '#lib/server/db/errors.js';
import { getBaseIncomePostDate } from '#lib/base-income.js';
import { markBaseIncomeMonthPosted } from '#lib/server/base-income.js';
import { getDateStringInTimeZone, normalizeTimeZone } from '#lib/date.js';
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
		const monthlyIncomeDayValue = getFormString(data, 'monthlyIncomeDay');
		const monthlyIncomeDay = Number(monthlyIncomeDayValue);
		const currentBalanceValue = getFormString(data, 'currentBalance').trim();
		const currentBalance = currentBalanceValue === '' ? 0 : Number(currentBalanceValue);
		const timezone = normalizeTimeZone(getFormString(data, 'timezone'));

		// Never send the password back, but keep the other fields so a failed
		// submission does not wipe the form on mobile or with JavaScript disabled.
		const draft = {
			name,
			email,
			baseIncome: baseIncomeValue,
			monthlyIncomeDay: monthlyIncomeDayValue,
			currentBalance: currentBalanceValue
		};
		const failWithDraft = (status: number, error: string) => fail(status, { error, ...draft });

		if (name.length < 2 || name.length > MAX_NAME_LENGTH) {
			return failWithDraft(400, `Name must be between 2 and ${MAX_NAME_LENGTH} characters.`);
		}
		if (!isValidEmail(email)) {
			return failWithDraft(400, 'Please provide a valid email address.');
		}
		const passwordError = getPasswordPolicyError(password);
		if (passwordError) {
			return failWithDraft(400, passwordError);
		}
		if (
			!baseIncomeValue.trim() ||
			!Number.isFinite(baseIncome) ||
			baseIncome < 0 ||
			baseIncome > MAX_FINANCIAL_AMOUNT
		) {
			return failWithDraft(400, 'Base income must be a non-negative number.');
		}
		if (!Number.isInteger(monthlyIncomeDay) || monthlyIncomeDay < 1 || monthlyIncomeDay > 31) {
			return failWithDraft(400, 'Monthly income day must be between 1 and 31.');
		}
		if (
			currentBalanceValue !== '' &&
			(!Number.isFinite(currentBalance) ||
				currentBalance < 0 ||
				currentBalance > MAX_FINANCIAL_AMOUNT)
		) {
			return failWithDraft(400, 'Current balance must be a non-negative number.');
		}

		const rateLimit = await checkAuthRateLimit('sign-up', event.getClientAddress());
		if (!rateLimit.allowed) {
			event.setHeaders({ 'Retry-After': String(rateLimit.retryAfterSeconds) });
			return failWithDraft(429, 'Too many authentication attempts. Please try again later.');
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
			return failWithDraft(400, 'That name or email is already in use.');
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
						monthlyIncomeDay,
						timezone
					})
					.returning({ id: users.id });
				return created.id;
			} catch (error) {
				if (isUniqueViolation(error)) return null;
				throw error;
			}
		})();

		if (!createdUserId) {
			return failWithDraft(400, 'That name or email is already in use.');
		}

		const today = getDateStringInTimeZone(timezone);
		const month = today.slice(0, 7);

		if (currentBalance > 0) {
			await db.insert(transactions).values({
				userId: createdUserId,
				title: 'Starting balance',
				amount: currentBalance,
				type: 'income',
				category: 'General',
				date: today
			});
		}

		// An account's first month is recorded manually through the starting
		// balance when its payday has already passed. If sign-up happens on the
		// payday with a starting balance, assume that balance includes it.
		const payday = getBaseIncomePostDate(month, monthlyIncomeDay);
		if (baseIncome > 0 && (payday < today || (payday === today && currentBalance > 0))) {
			await markBaseIncomeMonthPosted(createdUserId, month);
		}

		await createSessionCookie(cookies, createdUserId);

		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/');
	}
};
