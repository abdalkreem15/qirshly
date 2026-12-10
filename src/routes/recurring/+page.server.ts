import { db } from '#lib/server/db/index.js';
import {
	recurringTransactions,
	transactions,
	type RecurrenceFrequency,
	type TransactionType
} from '#lib/server/db/schema.js';
import {
	getLocalDateString,
	isValidDate,
	isValidUuid,
	MAX_CATEGORY_LENGTH,
	MAX_FINANCIAL_AMOUNT,
	MAX_RECURRING_TRANSACTIONS_PER_USER,
	MAX_TRANSACTION_TITLE_LENGTH,
	MAX_TRANSACTIONS_PER_USER,
	readFormData
} from '#lib/server/input-validation.js';
import { fail, redirect, type RequestEvent, type ServerLoad } from '@sveltejs/kit';
import { and, asc, eq, sql } from 'drizzle-orm';

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

const isRecurrenceFrequency = (value: string): value is RecurrenceFrequency =>
	value === 'weekly' || value === 'monthly' || value === 'yearly';

const getNextOccurrenceDate = (
	startDate: string,
	frequency: RecurrenceFrequency,
	occurrenceNumber: number
): string => {
	const [startYear, startMonth, startDay] = startDate.split('-').map(Number);
	let year = startYear;
	let month = startMonth - 1;
	let day = startDay;

	if (frequency === 'weekly') {
		const date = new Date(`${startDate}T00:00:00.000Z`);
		date.setUTCDate(date.getUTCDate() + occurrenceNumber * 7);
		return date.toISOString().slice(0, 10);
	}

	if (frequency === 'monthly') {
		const monthIndex = month + occurrenceNumber;
		year += Math.floor(monthIndex / 12);
		month = monthIndex % 12;
	} else {
		year += occurrenceNumber;
	}

	const finalDate = new Date(0);
	finalDate.setUTCHours(0, 0, 0, 0);
	finalDate.setUTCFullYear(year, month + 1, 0);
	const finalDayOfMonth = finalDate.getUTCDate();
	day = Math.min(day, finalDayOfMonth);
	return `${String(year).padStart(4, '0')}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
};

export const load: ServerLoad = async ({ locals }: { locals: App.Locals }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	const [rules, existingTransactions] = await Promise.all([
		db
			.select()
			.from(recurringTransactions)
			.where(eq(recurringTransactions.userId, locals.user.id))
			.orderBy(asc(recurringTransactions.nextDate)),
		db
			.select({ category: transactions.category })
			.from(transactions)
			.where(eq(transactions.userId, locals.user.id))
	]);

	return {
		rules,
		categories: [
			...new Set([
				'General',
				...existingTransactions.map((transaction) => transaction.category),
				...rules.map((rule) => rule.category)
			])
		],
		today: getLocalDateString()
	};
};

export const actions = {
	addRecurring: async ({ request, locals }: RequestEvent) => {
		if (!locals.user)
			return fail(401, { error: 'Please sign in to manage recurring transactions.' });

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const title = getFormString(data, 'title').trim();
		const amount = Number(data.get('amount'));
		const rawType = getFormString(data, 'type');
		const category = data.has('newCategory')
			? getFormString(data, 'newCategory').trim()
			: getFormString(data, 'category').trim() || 'General';
		const frequency = getFormString(data, 'frequency');
		const startDate = getFormString(data, 'startDate');
		const rawEndDate = getFormString(data, 'endDate');
		const endDate = rawEndDate || null;
		const type: TransactionType | undefined =
			rawType === 'income' || rawType === 'expense' ? rawType : undefined;

		if (
			!title ||
			title.length > MAX_TRANSACTION_TITLE_LENGTH ||
			!Number.isFinite(amount) ||
			amount <= 0 ||
			amount > MAX_FINANCIAL_AMOUNT ||
			!type ||
			!category ||
			category.length > MAX_CATEGORY_LENGTH ||
			!isRecurrenceFrequency(frequency) ||
			!isValidDate(startDate) ||
			(endDate !== null && (!isValidDate(endDate) || endDate < startDate))
		) {
			return fail(400, { error: 'Please provide valid recurring transaction details.' });
		}

		const [{ count: ruleCount }] = await db
			.select({ count: sql<number>`count(*)` })
			.from(recurringTransactions)
			.where(eq(recurringTransactions.userId, locals.user.id));
		if (Number(ruleCount) >= MAX_RECURRING_TRANSACTIONS_PER_USER) {
			return fail(429, { error: 'Recurring transaction limit reached. Delete a schedule first.' });
		}

		await db.insert(recurringTransactions).values({
			userId: locals.user.id,
			title,
			amount,
			type,
			category,
			frequency,
			startDate,
			nextDate: startDate,
			endDate
		});

		return { success: true };
	},

	recordOccurrence: async ({ request, locals }: RequestEvent) => {
		if (!locals.user)
			return fail(401, { error: 'Please sign in to manage recurring transactions.' });

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = getFormString(data, 'id');
		const scheduledDate = getFormString(data, 'scheduledDate');

		if (!isValidUuid(id) || !isValidDate(scheduledDate)) {
			return fail(400, { error: 'Invalid recurring transaction details.' });
		}

		const [rule] = await db
			.select()
			.from(recurringTransactions)
			.where(
				and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, locals.user.id))
			);
		const today = getLocalDateString();
		if (
			!rule ||
			!rule.isActive ||
			rule.nextDate !== scheduledDate ||
			scheduledDate > today ||
			(rule.endDate !== null && scheduledDate > rule.endDate)
		) {
			return fail(409, { error: 'This recurring transaction is no longer due.' });
		}

		const [{ count: transactionCount }] = await db
			.select({ count: sql<number>`count(*)` })
			.from(transactions)
			.where(eq(transactions.userId, locals.user.id));
		if (Number(transactionCount) >= MAX_TRANSACTIONS_PER_USER) {
			return fail(429, { error: 'Transaction limit reached. Delete some transactions first.' });
		}

		const nextOccurrenceNumber = rule.occurrencesMade + 1;
		const nextDate = getNextOccurrenceDate(rule.startDate, rule.frequency, nextOccurrenceNumber);
		const willContinue = rule.endDate === null || nextDate <= rule.endDate;
		const result = await db.execute(sql`
			WITH advanced AS (
				UPDATE recurring_transactions
				SET occurrences_made = ${nextOccurrenceNumber},
					next_date = ${nextDate},
					is_active = ${willContinue}
				WHERE id = ${id}
					AND user_id = ${locals.user.id}
					AND is_active = true
					AND next_date = ${scheduledDate}
					AND next_date <= ${today}
					AND (
						SELECT count(*) FROM transactions
						WHERE transactions.user_id = ${locals.user.id}
					) < ${MAX_TRANSACTIONS_PER_USER}
				RETURNING user_id, title, amount, type, category
			),
			inserted AS (
				INSERT INTO transactions (user_id, title, amount, type, category, date)
				SELECT user_id, title, amount, type, category, ${scheduledDate}
				FROM advanced
				RETURNING id
			)
			SELECT id FROM inserted
		`);

		if (result.rows.length === 0) {
			return fail(409, { error: 'This recurring transaction was already recorded.' });
		}

		return { success: true };
	},

	setRecurringStatus: async ({ request, locals }: RequestEvent) => {
		if (!locals.user)
			return fail(401, { error: 'Please sign in to manage recurring transactions.' });

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = getFormString(data, 'id');
		const rawActive = getFormString(data, 'active');
		if (!isValidUuid(id) || (rawActive !== 'true' && rawActive !== 'false')) {
			return fail(400, { error: 'Invalid recurring transaction details.' });
		}

		const shouldBeActive = rawActive === 'true';
		const [rule] = await db
			.select()
			.from(recurringTransactions)
			.where(
				and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, locals.user.id))
			);
		if (!rule) return fail(404, { error: 'Recurring transaction not found.' });
		if (shouldBeActive && rule.endDate !== null && rule.nextDate > rule.endDate) {
			return fail(400, { error: 'This recurring transaction has been completed.' });
		}

		await db
			.update(recurringTransactions)
			.set({ isActive: shouldBeActive })
			.where(
				and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, locals.user.id))
			);
		return { success: true };
	},

	deleteRecurring: async ({ request, locals }: RequestEvent) => {
		if (!locals.user)
			return fail(401, { error: 'Please sign in to manage recurring transactions.' });

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = getFormString(data, 'id');
		if (!isValidUuid(id)) return fail(400, { error: 'Invalid recurring transaction ID.' });

		await db
			.delete(recurringTransactions)
			.where(
				and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, locals.user.id))
			);
		return { success: true };
	}
};
