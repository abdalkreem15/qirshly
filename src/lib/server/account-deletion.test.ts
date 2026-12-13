import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { neon } from '@neondatabase/serverless';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Reads DATABASE_URL from the environment, falling back to the local .env file
 * so `npm test` exercises the real cascades without extra setup. When no
 * database is configured the suite is skipped.
 */
const getDatabaseUrl = (): string | undefined => {
	if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

	try {
		const env = readFileSync(resolve(process.cwd(), '.env'), 'utf8');
		const match = env.match(/^\s*DATABASE_URL\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s#]+))/m);
		return match?.[1] ?? match?.[2] ?? match?.[3];
	} catch {
		return undefined;
	}
};

const databaseUrl = getDatabaseUrl();
const sql = databaseUrl ? neon(databaseUrl) : null;

describe.skipIf(!sql)('account deletion', () => {
	const db = sql as NonNullable<typeof sql>;
	const suffix = randomUUID().slice(0, 8);

	const userA = randomUUID();
	const userB = randomUUID();
	const transactionA = randomUUID();
	const transactionB = randomUUID();
	const sessionA = randomUUID();
	const sessionB = randomUUID();

	let snapshotB: Awaited<ReturnType<typeof snapshotFor>>;

	const countsFor = async (userId: string) => {
		const [row] = await db`
			select
				(select count(*)::int from transactions where user_id = ${userId}) as transactions,
				(select count(*)::int from transaction_receipts where user_id = ${userId}) as receipts,
				(select count(*)::int from budgets where user_id = ${userId}) as budgets,
				(select count(*)::int from savings_goals where user_id = ${userId}) as goals,
				(select count(*)::int from recurring_transactions where user_id = ${userId}) as recurring,
				(select count(*)::int from base_income_postings where user_id = ${userId}) as postings,
				(select count(*)::int from sessions where user_id = ${userId}) as sessions
		`;
		return row;
	};

	const snapshotFor = async (userId: string, transactionId: string, sessionToken: string) => {
		const [transaction] = await db`
			select title, amount::text as amount, type, category, date
			from transactions where id = ${transactionId} and user_id = ${userId}
		`;
		const [receipt] = await db`
			select mime_type, file_name, byte_size, data
			from transaction_receipts where transaction_id = ${transactionId} and user_id = ${userId}
		`;
		const [budget] = await db`
			select category, monthly_limit::text as monthly_limit
			from budgets where user_id = ${userId}
		`;
		const [goal] = await db`
			select name, target_amount::text as target_amount, saved_amount::text as saved_amount
			from savings_goals where user_id = ${userId}
		`;
		const [recurring] = await db`
			select title, amount::text as amount, frequency, start_date, next_date, is_active
			from recurring_transactions where user_id = ${userId}
		`;
		const [posting] = await db`
			select month from base_income_postings where user_id = ${userId}
		`;
		const [session] = await db`
			select count(*)::int as count from sessions where token_hash = ${sessionToken}
		`;

		const sessionCount = Number(session?.count ?? 0);

		return { transaction, receipt, budget, goal, recurring, posting, sessionCount };
	};

	const insertFixtures = async (userId: string, transactionId: string, sessionToken: string) => {
		const label = userId === userA ? 'a' : 'b';

		await db`
			insert into users (id, name, email, password_hash, base_income, monthly_income_day)
			values (
				${userId},
				${`del-${label}-${suffix}`},
				${`del-${label}-${suffix}@example.invalid`},
				'x:y',
				100,
				1
			)
		`;
		await db`
			insert into transactions (id, user_id, title, amount, type, category, date)
			values (${transactionId}, ${userId}, ${`Txn ${label}`}, 25, 'expense', 'General', '2026-01-01')
		`;
		await db`
			insert into transaction_receipts (transaction_id, user_id, mime_type, file_name, byte_size, data)
			values (${transactionId}, ${userId}, 'image/png', ${`${label}.png`}, 3, 'abc')
		`;
		await db`
			insert into budgets (user_id, category, monthly_limit)
			values (${userId}, 'General', 50)
		`;
		await db`
			insert into savings_goals (user_id, name, target_amount, saved_amount)
			values (${userId}, ${`Goal ${label}`}, 100, 10)
		`;
		await db`
			insert into recurring_transactions
				(user_id, title, amount, type, category, frequency, start_date, next_date)
			values (${userId}, ${`Recurring ${label}`}, 10, 'expense', 'General', 'monthly', '2026-01-01', '2026-02-01')
		`;
		await db`
			insert into base_income_postings (user_id, month)
			values (${userId}, '2026-01')
		`;
		await db`
			insert into sessions (token_hash, user_id, expires_at)
			values (${sessionToken}, ${userId}, now() + interval '1 day')
		`;
	};

	beforeAll(async () => {
		await insertFixtures(userA, transactionA, sessionA);
		await insertFixtures(userB, transactionB, sessionB);
		snapshotB = await snapshotFor(userB, transactionB, sessionB);
	});

	afterAll(async () => {
		await db`delete from users where id in (${userA}, ${userB})`;
	});

	it('removes every record owned by the deleted user', async () => {
		const deleted = await db`delete from users where id = ${userA} returning id`;
		expect(deleted).toHaveLength(1);

		expect(await countsFor(userA)).toEqual({
			transactions: 0,
			receipts: 0,
			budgets: 0,
			goals: 0,
			recurring: 0,
			postings: 0,
			sessions: 0
		});

		// No receipt may remain pointing at the deleted user's transaction.
		const [orphanedReceipt] = await db`
			select count(*)::int as count
			from transaction_receipts
			where transaction_id = ${transactionA}
		`;
		expect(orphanedReceipt.count).toBe(0);
	});

	it('invalidates the deleted user’s sessions immediately', async () => {
		// hooks.server.ts resolves the user through this session table on every
		// request, so removing the row is enough to reject the old cookie.
		const [session] = await db`
			select count(*)::int as count from sessions where token_hash = ${sessionA}
		`;
		expect(session.count).toBe(0);
	});

	it("leaves another user's records untouched", async () => {
		expect(await countsFor(userB)).toEqual({
			transactions: 1,
			receipts: 1,
			budgets: 1,
			goals: 1,
			recurring: 1,
			postings: 1,
			sessions: 1
		});
		expect(await snapshotFor(userB, transactionB, sessionB)).toEqual(snapshotB);
	});

	it('can be repeated without errors or side effects', async () => {
		const repeated = await db`delete from users where id = ${userA} returning id`;
		expect(repeated).toHaveLength(0);

		expect(await countsFor(userA)).toEqual({
			transactions: 0,
			receipts: 0,
			budgets: 0,
			goals: 0,
			recurring: 0,
			postings: 0,
			sessions: 0
		});
		expect(await snapshotFor(userB, transactionB, sessionB)).toEqual(snapshotB);
	});
});
