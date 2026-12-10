import { db } from '#lib/server/db/index.js';
import {
	transactions,
	savingsGoals,
	budgets,
	type TransactionType
} from '#lib/server/db/schema.js';
import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import {
	MAX_BUDGET_CATEGORY_LENGTH,
	MAX_BUDGETS_PER_USER,
	MAX_CATEGORY_LENGTH,
	MAX_FINANCIAL_AMOUNT,
	MAX_GOAL_NAME_LENGTH,
	MAX_SAVINGS_GOALS_PER_USER,
	MAX_TRANSACTION_TITLE_LENGTH,
	MAX_TRANSACTIONS_PER_USER,
	getLocalDateString,
	isValidDate,
	isValidUuid,
	readFormData
} from '#lib/server/input-validation.js';

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

export const load: ServerLoad = async ({ locals, url }: { locals: App.Locals; url: URL }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	const userId = locals.user.id;

	const requestedMonth = url.searchParams.get('month') ?? getLocalDateString().slice(0, 7);
	const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth)
		? requestedMonth
		: getLocalDateString().slice(0, 7);
	const [year, monthNumber] = month.split('-').map(Number);
	const monthStart = `${month}-01`;
	const nextMonthStart = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);

	const allTransactions = await db
		.select()
		.from(transactions)
		.where(
			and(
				eq(transactions.userId, userId),
				gte(transactions.date, monthStart),
				lt(transactions.date, nextMonthStart)
			)
		)
		.orderBy(desc(transactions.date), desc(transactions.id));

	const [summary] = await db
		.select({
			totalIncome: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'income' THEN ${transactions.amount} ELSE 0 END), 0)`,
			totalExpense: sql<number>`COALESCE(SUM(CASE WHEN ${transactions.type} = 'expense' THEN ${transactions.amount} ELSE 0 END), 0)`
		})
		.from(transactions)
		.where(
			and(
				eq(transactions.userId, userId),
				gte(transactions.date, monthStart),
				lt(transactions.date, nextMonthStart)
			)
		);

	const goals = await db
		.select()
		.from(savingsGoals)
		.where(eq(savingsGoals.userId, userId))
		.orderBy(desc(savingsGoals.id));

	const userBudgets = await db
		.select()
		.from(budgets)
		.where(eq(budgets.userId, userId))
		.orderBy(desc(budgets.id));
	const monthlySpending = await db
		.select({
			category: transactions.category,
			spent: sql<number>`COALESCE(SUM(${transactions.amount}), 0)`
		})
		.from(transactions)
		.where(
			and(
				eq(transactions.userId, userId),
				eq(transactions.type, 'expense'),
				gte(transactions.date, monthStart),
				lt(transactions.date, nextMonthStart)
			)
		)
		.groupBy(transactions.category);
	const spendingByCategory = new Map(
		monthlySpending.map(({ category, spent }) => [category, Number(spent)])
	);

	return {
		month,
		transactions: allTransactions,
		summary: {
			totalIncome: Number(summary?.totalIncome ?? 0),
			totalExpense: Number(summary?.totalExpense ?? 0)
		},
		goals,
		budgets: userBudgets.map((budget) => ({
			...budget,
			spent: spendingByCategory.get(budget.category) ?? 0
		}))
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
		const date = getFormString(data, 'date') || getLocalDateString();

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

		const [{ count: transactionCount }] = await db
			.select({ count: sql<number>`count(*)` })
			.from(transactions)
			.where(eq(transactions.userId, locals.user.id));
		if (Number(transactionCount) >= MAX_TRANSACTIONS_PER_USER) {
			return fail(429, { error: 'Transaction limit reached. Delete some transactions first.' });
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
		const id = getFormString(data, 'id');
		const title = getFormString(data, 'title').trim();
		const amount = Number(data.get('amount'));
		const rawType = getFormString(data, 'type');
		const category = data.has('newCategory')
			? getFormString(data, 'newCategory').trim()
			: getFormString(data, 'category').trim() || 'General';
		const date = getFormString(data, 'date');
		const type: TransactionType | undefined =
			rawType === 'income' || rawType === 'expense' ? rawType : undefined;

		if (!isValidUuid(id)) {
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
		const id = getFormString(data, 'id');

		if (!isValidUuid(id)) {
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

		const [{ count: goalCount }] = await db
			.select({ count: sql<number>`count(*)` })
			.from(savingsGoals)
			.where(eq(savingsGoals.userId, locals.user.id));
		if (Number(goalCount) >= MAX_SAVINGS_GOALS_PER_USER) {
			return fail(429, { error: 'Savings goal limit reached. Delete a goal first.' });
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
		const id = getFormString(data, 'id');
		const addAmount = Number(data.get('addAmount'));

		if (!isValidUuid(id)) {
			return fail(400, { error: 'Invalid savings goal ID.' });
		}
		if (!Number.isFinite(addAmount) || addAmount <= 0 || addAmount > MAX_FINANCIAL_AMOUNT) {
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
	},

	withdrawGoal: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to withdraw from savings goals.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = getFormString(data, 'id');
		const withdrawAmount = Number(data.get('withdrawAmount'));

		if (!isValidUuid(id)) {
			return fail(400, { error: 'Invalid savings goal ID.' });
		}
		if (
			!Number.isFinite(withdrawAmount) ||
			withdrawAmount <= 0 ||
			withdrawAmount > MAX_FINANCIAL_AMOUNT
		) {
			return fail(400, { error: 'Invalid withdrawal amount.' });
		}

		const [updated] = await db
			.update(savingsGoals)
			.set({
				savedAmount: sql`${savingsGoals.savedAmount} - ${withdrawAmount}`
			})
			.where(
				and(
					eq(savingsGoals.id, id),
					eq(savingsGoals.userId, locals.user.id),
					sql`${savingsGoals.savedAmount} >= ${withdrawAmount}`
				)
			)
			.returning({ id: savingsGoals.id });

		if (!updated) {
			return fail(400, {
				error: 'Withdrawal exceeds the saved amount or the goal was not found.'
			});
		}

		return { success: true };
	},

	deleteGoal: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to delete savings goals.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = getFormString(data, 'id');

		if (!isValidUuid(id)) {
			return fail(400, { error: 'Invalid savings goal ID.' });
		}

		await db
			.delete(savingsGoals)
			.where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, locals.user.id)));
		return { success: true };
	},

	saveBudget: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to manage budgets.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const category = (
			data.has('newCategory') ? getFormString(data, 'newCategory') : getFormString(data, 'category')
		).trim();
		const monthlyLimit = Number(data.get('monthlyLimit'));

		if (
			!category ||
			category.length > MAX_BUDGET_CATEGORY_LENGTH ||
			!Number.isFinite(monthlyLimit) ||
			monthlyLimit <= 0 ||
			monthlyLimit > MAX_FINANCIAL_AMOUNT
		) {
			return fail(400, { error: 'Please provide a valid budget category and monthly limit.' });
		}

		const [existingBudget] = await db
			.select({ id: budgets.id })
			.from(budgets)
			.where(and(eq(budgets.userId, locals.user.id), eq(budgets.category, category)));
		if (!existingBudget) {
			const [{ count: budgetCount }] = await db
				.select({ count: sql<number>`count(*)` })
				.from(budgets)
				.where(eq(budgets.userId, locals.user.id));
			if (Number(budgetCount) >= MAX_BUDGETS_PER_USER) {
				return fail(429, { error: 'Budget limit reached. Delete a budget first.' });
			}
		}

		await db
			.insert(budgets)
			.values({ userId: locals.user.id, category, monthlyLimit })
			.onConflictDoUpdate({
				target: [budgets.userId, budgets.category],
				set: { monthlyLimit }
			});

		return { success: true };
	},

	deleteBudget: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to manage budgets.' });
		}

		const data = await readFormData(request);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const id = getFormString(data, 'id');

		if (!isValidUuid(id)) {
			return fail(400, { error: 'Invalid budget ID.' });
		}

		await db.delete(budgets).where(and(eq(budgets.id, id), eq(budgets.userId, locals.user.id)));
		return { success: true };
	}
};
