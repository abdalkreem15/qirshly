import {
	pgTable,
	uuid,
	text,
	real,
	integer,
	boolean,
	timestamp,
	index,
	uniqueIndex
} from 'drizzle-orm/pg-core';

export type TransactionType = 'income' | 'expense';
export type RecurrenceFrequency = 'weekly' | 'monthly' | 'yearly';

export const users = pgTable('users', {
	id: uuid('id').defaultRandom().primaryKey(),
	name: text('name').notNull().unique(),
	email: text('email').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	baseIncome: real('base_income').notNull().default(0),
	monthlyIncomeDay: integer('monthly_income_day').notNull().default(1),
	createdAt: timestamp('created_at').defaultNow().notNull()
});

export const transactions = pgTable('transactions', {
	id: uuid('id').defaultRandom().primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	title: text('title').notNull(),
	amount: real('amount').notNull(),
	type: text('type').$type<TransactionType>().notNull(),
	category: text('category').notNull().default('General'),
	date: text('date').notNull()
});

export const savingsGoals = pgTable('savings_goals', {
	id: uuid('id').defaultRandom().primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	name: text('name').notNull(),
	targetAmount: real('target_amount').notNull(),
	savedAmount: real('saved_amount').notNull().default(0)
});

export const budgets = pgTable(
	'budgets',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		category: text('category').notNull(),
		monthlyLimit: real('monthly_limit').notNull()
	},
	(table) => [uniqueIndex('budgets_user_category_idx').on(table.userId, table.category)]
);

export const recurringTransactions = pgTable(
	'recurring_transactions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		amount: real('amount').notNull(),
		type: text('type').$type<TransactionType>().notNull(),
		category: text('category').notNull().default('General'),
		frequency: text('frequency').$type<RecurrenceFrequency>().notNull(),
		startDate: text('start_date').notNull(),
		nextDate: text('next_date').notNull(),
		occurrencesMade: integer('occurrences_made').notNull().default(0),
		endDate: text('end_date'),
		isActive: boolean('is_active').notNull().default(true),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('recurring_transactions_user_due_idx').on(table.userId, table.isActive, table.nextDate)
	]
);

export const authRateLimits = pgTable(
	'auth_rate_limits',
	{
		key: text('key').primaryKey(),
		windowStartedAt: timestamp('window_started_at', { withTimezone: true }).notNull(),
		attempts: integer('attempts').notNull()
	},
	(table) => [index('auth_rate_limits_window_started_at_idx').on(table.windowStartedAt)]
);

export const sessions = pgTable(
	'sessions',
	{
		tokenHash: text('token_hash').primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('sessions_user_id_idx').on(table.userId),
		index('sessions_expires_at_idx').on(table.expiresAt)
	]
);

export type User = typeof users.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type SavingsGoal = typeof savingsGoals.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type RecurringTransaction = typeof recurringTransactions.$inferSelect;
