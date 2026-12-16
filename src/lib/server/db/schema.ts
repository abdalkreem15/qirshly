import { sql } from 'drizzle-orm';
import type { ContactCategory, ContactNotificationStatus } from '#lib/contact.js';
import {
	CONTACT_ATTACHMENT_CHUNK_BYTES,
	MAX_CONTACT_ATTACHMENT_BYTES,
	MAX_CONTACT_ATTACHMENT_CHUNKS
} from '#lib/contact-attachment.js';
import {
	pgTable,
	uuid,
	text,
	integer,
	boolean,
	timestamp,
	index,
	uniqueIndex,
	numeric,
	check,
	primaryKey
} from 'drizzle-orm/pg-core';

export type TransactionType = 'income' | 'expense';
export type RecurrenceFrequency = 'weekly' | 'monthly' | 'yearly';

const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: 'number' });

export const users = pgTable(
	'users',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		name: text('name').notNull().unique(),
		email: text('email').notNull().unique(),
		passwordHash: text('password_hash').notNull(),
		baseIncome: money('base_income').notNull().default(0),
		monthlyIncomeDay: integer('monthly_income_day').notNull().default(1),
		// IANA timezone used for "today", base-income posting, and reports.
		timezone: text('timezone').notNull().default('Africa/Cairo'),
		createdAt: timestamp('created_at').defaultNow().notNull()
	},
	(table) => [
		// Names and emails are compared case-insensitively by the application,
		// so enforce those uniqueness rules in the database as well.
		uniqueIndex('users_email_lower_idx').on(sql`lower(${table.email})`),
		uniqueIndex('users_name_lower_idx').on(sql`lower(${table.name})`),
		check('users_base_income_nonnegative', sql`${table.baseIncome} >= 0`),
		check('users_monthly_income_day_range', sql`${table.monthlyIncomeDay} BETWEEN 1 AND 31`),
		check('users_timezone_length', sql`char_length(${table.timezone}) BETWEEN 1 AND 64`)
	]
);

export const baseIncomePostings = pgTable(
	'base_income_postings',
	{
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		month: text('month').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		// One row per user and month acts as an idempotency ledger, so a month's
		// base income is posted at most once even with concurrent requests.
		primaryKey({ columns: [table.userId, table.month] }),
		check('base_income_postings_month_format', sql`${table.month} ~ '^\\d{4}-(0[1-9]|1[0-2])$'`)
	]
);

export const transactions = pgTable(
	'transactions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		amount: money('amount').notNull(),
		type: text('type').$type<TransactionType>().notNull(),
		category: text('category').notNull().default('General'),
		date: text('date').notNull()
	},
	(table) => [
		index('transactions_user_date_idx').on(table.userId, table.date),
		check(
			'transactions_amount_positive',
			sql`${table.amount} > 0 AND ${table.amount} <= 1000000000`
		),
		check('transactions_type_valid', sql`${table.type} IN ('income', 'expense')`)
	]
);

export const transactionReceipts = pgTable(
	'transaction_receipts',
	{
		transactionId: uuid('transaction_id')
			.primaryKey()
			.references(() => transactions.id, { onDelete: 'cascade' }),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		mimeType: text('mime_type').notNull(),
		fileName: text('file_name').notNull(),
		byteSize: integer('byte_size').notNull(),
		// Base64-encoded image bytes. Keeping the payload in a separate table
		// means transaction list and report queries never fetch it.
		data: text('data').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('transaction_receipts_user_id_idx').on(table.userId),
		check(
			'transaction_receipts_byte_size_range',
			sql`${table.byteSize} > 0 AND ${table.byteSize} <= 1048576`
		),
		check(
			'transaction_receipts_mime_type_valid',
			sql`${table.mimeType} IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')`
		)
	]
);

export const savingsGoals = pgTable(
	'savings_goals',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		targetAmount: money('target_amount').notNull(),
		savedAmount: money('saved_amount').notNull().default(0)
	},
	(table) => [
		index('savings_goals_user_id_idx').on(table.userId),
		check('savings_goals_target_positive', sql`${table.targetAmount} > 0`),
		check('savings_goals_saved_nonnegative', sql`${table.savedAmount} >= 0`),
		check('savings_goals_saved_within_target', sql`${table.savedAmount} <= ${table.targetAmount}`)
	]
);

export const budgets = pgTable(
	'budgets',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		category: text('category').notNull(),
		monthlyLimit: money('monthly_limit').notNull()
	},
	(table) => [
		uniqueIndex('budgets_user_category_idx').on(table.userId, table.category),
		check('budgets_monthly_limit_positive', sql`${table.monthlyLimit} > 0`)
	]
);

export const recurringTransactions = pgTable(
	'recurring_transactions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		title: text('title').notNull(),
		amount: money('amount').notNull(),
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
		index('recurring_transactions_user_due_idx').on(table.userId, table.isActive, table.nextDate),
		check(
			'recurring_transactions_amount_positive',
			sql`${table.amount} > 0 AND ${table.amount} <= 1000000000`
		),
		check('recurring_transactions_type_valid', sql`${table.type} IN ('income', 'expense')`),
		check(
			'recurring_transactions_frequency_valid',
			sql`${table.frequency} IN ('weekly', 'monthly', 'yearly')`
		)
	]
);

export const contactMessages = pgTable(
	'contact_messages',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		category: text('category').$type<ContactCategory>().notNull(),
		message: text('message').notNull(),
		replyEmail: text('reply_email'),
		userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		notificationStatus: text('notification_status')
			.$type<ContactNotificationStatus>()
			.default('disabled')
			.notNull(),
		notificationAttempts: integer('notification_attempts').default(0).notNull(),
		notificationClaimToken: uuid('notification_claim_token'),
		notificationClaimedUntil: timestamp('notification_claimed_until', { withTimezone: true }),
		notificationLastAttemptAt: timestamp('notification_last_attempt_at', { withTimezone: true }),
		notificationSentAt: timestamp('notification_sent_at', { withTimezone: true }),
		notificationLastError: text('notification_last_error')
	},
	(table) => [
		index('contact_messages_created_at_idx').on(table.createdAt),
		index('contact_messages_user_id_idx').on(table.userId),
		index('contact_messages_notification_retry_idx').on(
			table.notificationStatus,
			table.notificationClaimedUntil,
			table.createdAt
		),
		check(
			'contact_messages_category_valid',
			sql`${table.category} IN ('bug_report', 'feature_request', 'general_inquiry')`
		),
		check(
			'contact_messages_message_length',
			sql`char_length(${table.message}) BETWEEN 5 AND 2000 AND btrim(${table.message}) <> ''`
		),
		check(
			'contact_messages_reply_email_valid',
			sql`${table.replyEmail} IS NULL OR (char_length(${table.replyEmail}) BETWEEN 1 AND 254 AND ${table.replyEmail} !~ '[[:cntrl:]]')`
		),
		check(
			'contact_messages_notification_status_valid',
			sql`${table.notificationStatus} IN ('pending', 'sent', 'failed', 'disabled')`
		),
		check(
			'contact_messages_notification_attempts_nonnegative',
			sql`${table.notificationAttempts} >= 0`
		),
		check(
			'contact_messages_notification_error_length',
			sql`${table.notificationLastError} IS NULL OR char_length(${table.notificationLastError}) <= 64`
		)
	]
);

export const contactMessageAttachments = pgTable(
	'contact_message_attachments',
	{
		contactMessageId: uuid('contact_message_id')
			.primaryKey()
			.references(() => contactMessages.id, { onDelete: 'cascade' }),
		mimeType: text('mime_type').notNull(),
		byteSize: integer('byte_size').notNull(),
		// Base64 image bytes. Kept out of contact_messages so message and
		// notification claim queries never fetch the payload.
		data: text('data').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		check(
			'contact_message_attachments_byte_size_range',
			sql`${table.byteSize} > 0 AND ${table.byteSize} <= ${MAX_CONTACT_ATTACHMENT_BYTES}`
		),
		check(
			'contact_message_attachments_mime_type_valid',
			sql`${table.mimeType} IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')`
		),
		check('contact_message_attachments_data_not_empty', sql`${table.data} <> ''`)
	]
);

export const contactUploadSessions = pgTable(
	'contact_upload_sessions',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		tokenHash: text('token_hash').notNull().unique(),
		expectedSize: integer('expected_size').notNull(),
		chunkCount: integer('chunk_count').notNull(),
		// Optional MIME type declared by the browser. Used only to reject
		// mismatched content at validation time; never used for storage.
		declaredMime: text('declared_mime'),
		sealed: boolean('sealed').default(false).notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		index('contact_upload_sessions_expires_at_idx').on(table.expiresAt),
		check(
			'contact_upload_sessions_expected_size_range',
			sql`${table.expectedSize} > 0 AND ${table.expectedSize} <= ${MAX_CONTACT_ATTACHMENT_BYTES}`
		),
		check(
			'contact_upload_sessions_chunk_count_range',
			sql`${table.chunkCount} > 0 AND ${table.chunkCount} <= ${MAX_CONTACT_ATTACHMENT_CHUNKS}`
		),
		check(
			'contact_upload_sessions_declared_mime_valid',
			sql`${table.declaredMime} IS NULL OR ${table.declaredMime} IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')`
		)
	]
);

export const contactUploadChunks = pgTable(
	'contact_upload_chunks',
	{
		sessionId: uuid('session_id')
			.notNull()
			.references(() => contactUploadSessions.id, { onDelete: 'cascade' }),
		chunkIndex: integer('chunk_index').notNull(),
		byteLength: integer('byte_length').notNull(),
		data: text('data').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(table) => [
		primaryKey({ columns: [table.sessionId, table.chunkIndex] }),
		check('contact_upload_chunks_index_nonnegative', sql`${table.chunkIndex} >= 0`),
		check(
			'contact_upload_chunks_byte_length_positive',
			sql`${table.byteLength} > 0 AND ${table.byteLength} <= ${CONTACT_ATTACHMENT_CHUNK_BYTES}`
		),
		check('contact_upload_chunks_data_not_empty', sql`${table.data} <> ''`)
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
export type BaseIncomePosting = typeof baseIncomePostings.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type TransactionReceipt = typeof transactionReceipts.$inferSelect;
export type SavingsGoal = typeof savingsGoals.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type RecurringTransaction = typeof recurringTransactions.$inferSelect;
export type ContactMessage = typeof contactMessages.$inferSelect;
export type ContactMessageAttachment = typeof contactMessageAttachments.$inferSelect;
export type ContactUploadSession = typeof contactUploadSessions.$inferSelect;
export type ContactUploadChunk = typeof contactUploadChunks.$inferSelect;
