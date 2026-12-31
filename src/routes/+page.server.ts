import { db } from '#lib/server/db/index.js';
import {
	transactions,
	savingsGoals,
	budgets,
	transactionReceipts,
	type TransactionType
} from '#lib/server/db/schema.js';
import { fail, redirect, type ServerLoad, type RequestEvent } from '@sveltejs/kit';
import { and, desc, eq, getTableColumns, gte, lt, sql } from 'drizzle-orm';
import { MAX_RECEIPT_STORAGE_BYTES_PER_USER } from '#lib/receipts.js';
import { getDateStringInTimeZone, normalizeTimeZone } from '#lib/date.js';
import { ensureBaseIncomePosted } from '#lib/server/base-income.js';
import { readReceiptUpload } from '#lib/server/receipts.js';
import {
	MAX_BUDGET_CATEGORY_LENGTH,
	MAX_BUDGETS_PER_USER,
	MAX_CATEGORY_LENGTH,
	MAX_FINANCIAL_AMOUNT,
	MAX_GOAL_NAME_LENGTH,
	MAX_SAVINGS_GOALS_PER_USER,
	MAX_TRANSACTION_REQUEST_BODY_BYTES,
	MAX_TRANSACTION_TITLE_LENGTH,
	MAX_TRANSACTIONS_PER_USER,
	isValidDate,
	isValidUuid,
	readFormData
} from '#lib/server/input-validation.js';

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

const getReceiptStorageLimitError = async (
	userId: string,
	addedBytes: number
): Promise<string | null> => {
	if (addedBytes <= 0) return null;

	const [usage] = await db
		.select({ total: sql<number>`COALESCE(SUM(${transactionReceipts.byteSize}), 0)` })
		.from(transactionReceipts)
		.where(eq(transactionReceipts.userId, userId));

	if (Number(usage?.total ?? 0) + addedBytes > MAX_RECEIPT_STORAGE_BYTES_PER_USER) {
		return 'Receipt storage limit reached. Remove some receipts first.';
	}
	return null;
};

const getReceiptByteSize = async (transactionId: string, userId: string): Promise<number> => {
	const [receipt] = await db
		.select({ byteSize: transactionReceipts.byteSize })
		.from(transactionReceipts)
		.where(
			and(
				eq(transactionReceipts.transactionId, transactionId),
				eq(transactionReceipts.userId, userId)
			)
		);
	return receipt?.byteSize ?? 0;
};

export const load: ServerLoad = async ({ locals, url }: { locals: App.Locals; url: URL }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	const userId = locals.user.id;
	const timezone = normalizeTimeZone(locals.user.timezone);
	const today = getDateStringInTimeZone(timezone);

	await ensureBaseIncomePosted(
		{
			userId,
			baseIncome: locals.user.baseIncome,
			monthlyIncomeDay: locals.user.monthlyIncomeDay
		},
		timezone
	);

	const requestedMonth = url.searchParams.get('month') ?? today.slice(0, 7);
	const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(requestedMonth) ? requestedMonth : today.slice(0, 7);
	const [year, monthNumber] = month.split('-').map(Number);
	const monthStart = `${month}-01`;
	const nextMonthStart = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);

	const [transactionRows, summaryRows, categorySpending, goals, userBudgets, categoryRows] =
		await Promise.all([
			db
				.select({
					...getTableColumns(transactions),
					receiptFileName: transactionReceipts.fileName,
					receiptMimeType: transactionReceipts.mimeType,
					receiptByteSize: transactionReceipts.byteSize
				})
				.from(transactions)
				.leftJoin(transactionReceipts, eq(transactionReceipts.transactionId, transactions.id))
				.where(
					and(
						eq(transactions.userId, userId),
						gte(transactions.date, monthStart),
						lt(transactions.date, nextMonthStart)
					)
				)
				.orderBy(desc(transactions.date), desc(transactions.id))
				.limit(50),
			db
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
				),
			db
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
				.groupBy(transactions.category),
			db
				.select()
				.from(savingsGoals)
				.where(eq(savingsGoals.userId, userId))
				.orderBy(desc(savingsGoals.id)),
			db.select().from(budgets).where(eq(budgets.userId, userId)).orderBy(desc(budgets.id)),
			db
				.selectDistinct({ category: transactions.category })
				.from(transactions)
				.where(eq(transactions.userId, userId))
		]);

	const summary = summaryRows[0];
	const allTransactions = transactionRows.map((row) => {
		const { receiptFileName, receiptMimeType, receiptByteSize, ...transaction } = row;
		return {
			...transaction,
			receipt:
				receiptFileName && receiptMimeType && receiptByteSize
					? { fileName: receiptFileName, mimeType: receiptMimeType, byteSize: receiptByteSize }
					: null
		};
	});

	const spendingByCategory = new Map(
		categorySpending.map(({ category, spent }) => [category, Number(spent)])
	);
	const categories = Array.from(
		new Set([
			'General',
			...categoryRows.map(({ category }) => category),
			...userBudgets.map((budget) => budget.category)
		])
	).sort((a, b) => a.localeCompare(b));

	return {
		month,
		today,
		timezone,
		transactions: allTransactions,
		categories,
		summary: {
			totalIncome: Number(summary?.totalIncome ?? 0),
			totalExpense: Number(summary?.totalExpense ?? 0)
		},
		goals,
		budgets: userBudgets.map((budget) => ({
			...budget,
			spent: spendingByCategory.get(budget.category) ?? 0
		})),
		expenseByCategory: categorySpending
			.map(({ category, spent }) => ({ category, amount: Number(spent) }))
			.sort((a, b) => b.amount - a.amount)
	};
};

export const actions = {
	addTransaction: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to add transactions.' });
		}

		const data = await readFormData(request, MAX_TRANSACTION_REQUEST_BODY_BYTES);
		if (!data) return fail(413, { error: 'Request body is too large.' });
		const title = getFormString(data, 'title').trim();
		const amount = Number(data.get('amount'));
		const rawType = getFormString(data, 'type');
		const category = data.has('newCategory')
			? getFormString(data, 'newCategory').trim()
			: getFormString(data, 'category').trim() || 'General';
		const date = getFormString(data, 'date') || getDateStringInTimeZone(locals.user.timezone);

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

		const receiptResult = await readReceiptUpload(data);
		if (receiptResult.error) {
			return fail(400, { error: receiptResult.error });
		}
		const receipt = receiptResult.receipt;

		if (receipt) {
			const storageError = await getReceiptStorageLimitError(locals.user.id, receipt.byteSize);
			if (storageError) return fail(429, { error: storageError });
		}

		const [{ count: transactionCount }] = await db
			.select({ count: sql<number>`count(*)` })
			.from(transactions)
			.where(eq(transactions.userId, locals.user.id));
		if (Number(transactionCount) >= MAX_TRANSACTIONS_PER_USER) {
			return fail(429, { error: 'Transaction limit reached. Delete some transactions first.' });
		}

		const [created] = await db
			.insert(transactions)
			.values({
				title,
				amount,
				type,
				category,
				date,
				userId: locals.user.id
			})
			.returning({ id: transactions.id });

		if (receipt) {
			try {
				await db.insert(transactionReceipts).values({
					transactionId: created.id,
					userId: locals.user.id,
					mimeType: receipt.mimeType,
					fileName: receipt.fileName,
					byteSize: receipt.byteSize,
					data: receipt.data
				});
			} catch {
				// Do not leave a transaction without the receipt the user chose.
				await db
					.delete(transactions)
					.where(and(eq(transactions.id, created.id), eq(transactions.userId, locals.user.id)));
				return fail(500, { error: 'Could not save the receipt. Please try again.' });
			}
		}

		return { success: true, receiptStatus: receipt ? 'attached' : 'none' };
	},

	updateTransaction: async ({ request, locals }: RequestEvent) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to update transactions.' });
		}

		const data = await readFormData(request, MAX_TRANSACTION_REQUEST_BODY_BYTES);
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

		const receiptResult = await readReceiptUpload(data);
		if (receiptResult.error) {
			return fail(400, { error: receiptResult.error });
		}
		const receipt = receiptResult.receipt;
		const removeReceipt = getFormString(data, 'removeReceipt') !== '';

		const [existingTransaction] = await db
			.select()
			.from(transactions)
			.where(and(eq(transactions.id, id), eq(transactions.userId, locals.user.id)));
		if (!existingTransaction) {
			return fail(404, { error: 'Transaction not found.' });
		}

		const previousReceiptBytes = await getReceiptByteSize(id, locals.user.id);
		if (receipt) {
			const storageError = await getReceiptStorageLimitError(
				locals.user.id,
				receipt.byteSize - previousReceiptBytes
			);
			if (storageError) return fail(429, { error: storageError });
		}

		const [updated] = await db
			.update(transactions)
			.set({ title, amount, type, category, date })
			.where(and(eq(transactions.id, id), eq(transactions.userId, locals.user.id)))
			.returning({ id: transactions.id });

		if (!updated) {
			return fail(404, { error: 'Transaction not found.' });
		}

		try {
			if (receipt) {
				await db
					.insert(transactionReceipts)
					.values({
						transactionId: id,
						userId: locals.user.id,
						mimeType: receipt.mimeType,
						fileName: receipt.fileName,
						byteSize: receipt.byteSize,
						data: receipt.data
					})
					.onConflictDoUpdate({
						target: transactionReceipts.transactionId,
						set: {
							mimeType: receipt.mimeType,
							fileName: receipt.fileName,
							byteSize: receipt.byteSize,
							data: receipt.data
						}
					});
			} else if (removeReceipt) {
				await db
					.delete(transactionReceipts)
					.where(
						and(
							eq(transactionReceipts.transactionId, id),
							eq(transactionReceipts.userId, locals.user.id)
						)
					);
			}
		} catch {
			// The transaction row is updated before the receipt. Revert it so a
			// failed receipt write cannot leave the request half-applied.
			await db
				.update(transactions)
				.set({
					title: existingTransaction.title,
					amount: existingTransaction.amount,
					type: existingTransaction.type,
					category: existingTransaction.category,
					date: existingTransaction.date
				})
				.where(and(eq(transactions.id, id), eq(transactions.userId, locals.user.id)));
			return fail(500, { error: 'Could not save the receipt. Please try again.' });
		}

		const receiptStatus = receipt
			? 'attached'
			: removeReceipt && previousReceiptBytes > 0
				? 'removed'
				: 'none';

		return { success: true, receiptStatus };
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

		const [deleted] = await db
			.delete(savingsGoals)
			.where(
				and(
					eq(savingsGoals.id, id),
					eq(savingsGoals.userId, locals.user.id),
					// Match the UI: only a fully funded goal can be removed.
					sql`${savingsGoals.savedAmount} >= ${savingsGoals.targetAmount}`
				)
			)
			.returning({ id: savingsGoals.id });

		if (!deleted) {
			return fail(400, { error: 'Only completed savings goals can be removed.' });
		}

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
