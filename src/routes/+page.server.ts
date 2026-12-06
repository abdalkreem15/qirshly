import { db } from '#lib/server/db/index.js';
import { transactions, savingsGoals, type TransactionType } from '#lib/server/db/schema.js';
import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { and, desc, eq, sql } from 'drizzle-orm';
import {
	MAX_CATEGORY_LENGTH,
	MAX_FINANCIAL_AMOUNT,
	MAX_GOAL_NAME_LENGTH,
	MAX_TRANSACTION_TITLE_LENGTH,
	readFormData
} from '#lib/server/input-validation.js';

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

const isValidDate = (value: string) =>
	/^\d{4}-\d{2}-\d{2}$/.test(value) &&
	!Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
	new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

export const load: ServerLoad = async ({ locals }: { locals: App.Locals }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	const userId = locals.user.id;

	const allTransactions = await db
		.select()
		.from(transactions)
		.where(eq(transactions.userId, userId))
		.orderBy(desc(transactions.date), desc(transactions.id));

	const [summary] = await db
		.select({
			totalIncome: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)`,
			totalExpense: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)`
		})
		.from(transactions)
		.where(eq(transactions.userId, userId));

	const goals = await db
		.select()
		.from(savingsGoals)
		.where(eq(savingsGoals.userId, userId))
		.orderBy(desc(savingsGoals.id));

	return {
		transactions: allTransactions,
		summary: {
			totalIncome: Number(summary?.totalIncome ?? 0),
			totalExpense: Number(summary?.totalExpense ?? 0)
		},
		goals
	};
};

export const actions = {
	addTransaction: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to add transactions.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const title = getFormString(data, 'title').trim();
		const amount = Number(data.get('amount'));
		const rawType = getFormString(data, 'type');
		const category = data.has('newCategory')
			? getFormString(data, 'newCategory').trim()
			: getFormString(data, 'category').trim() || 'General';
		const date = getFormString(data, 'date') || new Date().toISOString().split('T')[0];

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
			!isValidDate(date)
		) {
			return fail(400, { error: 'Please provide valid transaction details.' });
		}

		await db.insert(transactions).values({
			title,
			amount,
			type,
			category,
			date,
			userId: locals.user.id
		});

		return { success: true };
	},

	updateTransaction: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to update transactions.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = Number(data.get('id'));
		const title = getFormString(data, 'title').trim();
		const amount = Number(data.get('amount'));
		const rawType = getFormString(data, 'type');
		const category = data.has('newCategory')
			? getFormString(data, 'newCategory').trim()
			: getFormString(data, 'category').trim() || 'General';
		const date = getFormString(data, 'date');
		const type: TransactionType | undefined =
			rawType === 'income' || rawType === 'expense' ? rawType : undefined;

		if (!Number.isInteger(id) || id <= 0) {
			return fail(400, { error: 'Invalid transaction ID.' });
		}
		if (
			!title ||
			title.length > MAX_TRANSACTION_TITLE_LENGTH ||
			!Number.isFinite(amount) ||
			amount <= 0 ||
			amount > MAX_FINANCIAL_AMOUNT ||
			!type ||
			!category ||
			category.length > MAX_CATEGORY_LENGTH ||
			!isValidDate(date)
		) {
			return fail(400, { error: 'Please provide valid transaction details.' });
		}

		const [updated] = await db
			.update(transactions)
			.set({ title, amount, type, category, date })
			.where(and(eq(transactions.id, id), eq(transactions.userId, locals.user.id)))
			.returning({ id: transactions.id });

		if (!updated) {
			return fail(404, { error: 'Transaction not found.' });
		}

		return { success: true };
	},

	deleteTransaction: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to delete transactions.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = Number(data.get('id'));

		if (!Number.isInteger(id) || id <= 0) {
			return fail(400, { error: 'Invalid transaction ID.' });
		}

		await db
			.delete(transactions)
			.where(and(eq(transactions.id, id), eq(transactions.userId, locals.user.id)));
		return { success: true };
	},

	addGoal: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to add savings goals.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const name = getFormString(data, 'name').trim();
		const targetAmount = Number(data.get('targetAmount'));
		const savedAmount = Number(data.get('savedAmount') || 0);

		if (
			!name ||
			name.length > MAX_GOAL_NAME_LENGTH ||
			!Number.isFinite(targetAmount) ||
			targetAmount <= 0 ||
			targetAmount > MAX_FINANCIAL_AMOUNT ||
			!Number.isFinite(savedAmount) ||
			savedAmount < 0 ||
			savedAmount > targetAmount
		) {
			return fail(400, { error: 'Please provide valid savings goal details.' });
		}

		await db.insert(savingsGoals).values({
			name,
			targetAmount,
			savedAmount,
			userId: locals.user.id
		});

		return { success: true };
	},

	contributeGoal: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to contribute to savings goals.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = Number(data.get('id'));
		const addAmount = Number(data.get('addAmount'));

		if (
			!Number.isInteger(id) ||
			id <= 0 ||
			!Number.isFinite(addAmount) ||
			addAmount <= 0 ||
			addAmount > MAX_FINANCIAL_AMOUNT
		) {
			return fail(400, { error: 'Invalid contribution amount.' });
		}

		const [updated] = await db
			.update(savingsGoals)
			.set({
				savedAmount: sql`${savingsGoals.savedAmount} + ${addAmount}`
			})
			.where(
				and(
					eq(savingsGoals.id, id),
					eq(savingsGoals.userId, locals.user.id),
					sql`${savingsGoals.savedAmount} + ${addAmount} <= ${savingsGoals.targetAmount}`
				)
			)
			.returning({ id: savingsGoals.id });

		if (!updated) {
			return fail(400, {
				error: 'Contribution exceeds the remaining target or the goal was not found.'
			});
		}

		return { success: true };
	}
};
