import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { neon } from '@neondatabase/serverless';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * Exercises the PostgreSQL rate-limit, submission, notification-claim, and
 * account-deletion behavior against a real database. Skipped when no database
 * URL is configured, matching the existing account-deletion integration test.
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

describe.skipIf(!sql)('contact database functions', () => {
	const db = sql as NonNullable<typeof sql>;
	const createdReplyEmails: string[] = [];
	const rateLimitKeys: string[] = [];
	const createdMessageIds: string[] = [];
	const createdUserIds: string[] = [];

	const submissionMessage = 'This message is long enough to satisfy the database constraint.';

	interface SubmissionRow {
		outcome: string;
		message_id: string | null;
		retry_after_seconds: number | null;
	}
	interface IdRow {
		id: string;
	}
	interface ClaimRow {
		id: string;
		claim_token: string;
		attempts: number;
	}
	interface AttemptsRow {
		attempts: number;
	}
	interface CountRow {
		count: number;
	}
	interface CompletedRow {
		completed: boolean;
	}
	interface StoredMessageRow {
		notification_status: string;
		notification_claim_token: string | null;
		notification_attempts: number;
		user_id: string | null;
		message: string;
	}

	const rowsOf = async <T>(query: Promise<unknown>): Promise<T[]> => (await query) as T[];

	const uniqueMarker = (label: string) => {
		const marker = `${label}-${randomUUID()}@example.invalid`;
		createdReplyEmails.push(marker);
		return marker;
	};

	const uniqueKey = (label: string) => {
		const key = `${label}-${randomUUID()}`;
		rateLimitKeys.push(key);
		return key;
	};

	const submit = async (options: {
		ipKey: string;
		accountKey?: string | null;
		ipLimit?: number;
		accountLimit?: number;
		replyEmail?: string | null;
		proofHash?: string | null;
		userId?: string | null;
		notificationPending?: boolean;
	}) => {
		let proofHash = options.proofHash ?? null;
		if (options.replyEmail && options.proofHash === undefined) {
			proofHash = randomBytes(32).toString('hex');
			await db`
				insert into contact_email_verifications (
					email,
					token_hash,
					expires_at,
					consumed_at,
					proof_hash,
					proof_expires_at
				)
				values (
					${options.replyEmail},
					${randomBytes(32).toString('hex')},
					now() + interval '10 minutes',
					now(),
					${proofHash},
					now() + interval '10 minutes'
				)
			`;
		}

		const rows = await rowsOf<SubmissionRow>(db`
			select outcome, message_id, retry_after_seconds
			from submit_contact_message(
				'bug_report',
				${submissionMessage},
				${options.replyEmail ?? null},
				${options.userId ?? null}::uuid,
				${options.ipKey},
				${options.accountKey ?? null},
				${options.ipLimit ?? 3},
				${3600},
				${options.accountLimit ?? 5},
				${86400},
				${options.notificationPending ?? false},
				${proofHash}
			)
		`);

		for (const row of rows) {
			if (row.message_id) createdMessageIds.push(row.message_id);
		}
		return rows;
	};

	afterAll(async () => {
		for (const id of createdMessageIds) {
			await db`delete from contact_messages where id = ${id}::uuid`;
		}
		for (const email of createdReplyEmails) {
			await db`delete from contact_messages where reply_email = ${email}`;
			await db`delete from contact_email_verifications where email = ${email}`;
		}
		for (const key of rateLimitKeys) {
			await db`delete from auth_rate_limits where key = ${key}`;
		}
		for (const userId of createdUserIds) {
			await db`delete from users where id = ${userId}::uuid`;
		}
	});

	it('serializes concurrent anonymous submissions at the IP limit', async () => {
		const ipKey = uniqueKey('contact-ip-test');
		const marker = uniqueMarker('ip-limit');

		const results = (
			await Promise.all(Array.from({ length: 5 }, () => submit({ ipKey, replyEmail: marker })))
		).flat();

		const accepted = results.filter((row) => row.outcome === 'accepted');
		const limited = results.filter((row) => row.outcome === 'rate_limited');
		expect(accepted).toHaveLength(3);
		expect(limited).toHaveLength(2);
		expect(limited.every((row) => Number(row.retry_after_seconds) > 0)).toBe(true);

		const [stored] = await rowsOf<CountRow>(db`
			select count(*)::int as count from contact_messages where reply_email = ${marker}
		`);
		expect(stored.count).toBe(3);

		const [bucket] = await rowsOf<AttemptsRow>(db`
			select attempts from auth_rate_limits where key = ${ipKey}
		`);
		expect(bucket.attempts).toBe(3);
	});

	it('counts only successful submissions against both limits', async () => {
		const ipKey = uniqueKey('contact-ip-account-test');
		const accountKey = uniqueKey('contact-account-test');
		const marker = uniqueMarker('account-limit');

		const results = (
			await Promise.all(
				Array.from({ length: 4 }, () =>
					submit({
						ipKey,
						accountKey,
						ipLimit: 10,
						accountLimit: 2,
						replyEmail: marker
					})
				)
			)
		).flat();

		expect(results.filter((row) => row.outcome === 'accepted')).toHaveLength(2);
		expect(results.filter((row) => row.outcome === 'rate_limited')).toHaveLength(2);

		const [ipBucket] = await rowsOf<AttemptsRow>(
			db`select attempts from auth_rate_limits where key = ${ipKey}`
		);
		const [accountBucket] = await rowsOf<AttemptsRow>(db`
			select attempts from auth_rate_limits where key = ${accountKey}
		`);
		expect(ipBucket.attempts).toBe(2);
		expect(accountBucket.attempts).toBe(2);
	});

	it('allows only one concurrent worker to claim a notification', async () => {
		const marker = uniqueMarker('claim');
		const [message] = await rowsOf<IdRow>(db`
			insert into contact_messages (category, message, reply_email, notification_status)
			values ('general_inquiry', ${submissionMessage}, ${marker}, 'pending')
			returning id
		`);
		createdMessageIds.push(message.id);

		const claimed = (
			await Promise.all(
				Array.from({ length: 4 }, () =>
					rowsOf<ClaimRow>(db`
						select id, claim_token, attempts
						from claim_contact_notifications(1, ${message.id}::uuid)
					`)
				)
			)
		).flat();
		expect(claimed).toHaveLength(1);
		expect(claimed[0].attempts).toBe(1);

		const [sent] = await rowsOf<CompletedRow>(db`
			select complete_contact_notification(
				${message.id}::uuid,
				${claimed[0].claim_token}::uuid,
				'sent',
				null
			) as completed
		`);
		expect(sent.completed).toBe(true);

		const [stale] = await rowsOf<CompletedRow>(db`
			select complete_contact_notification(
				${message.id}::uuid,
				${claimed[0].claim_token}::uuid,
				'failed',
				'late_worker'
			) as completed
		`);
		expect(stale.completed).toBe(false);

		const [stored] = await rowsOf<StoredMessageRow>(db`
			select notification_status, notification_claim_token, notification_attempts
			from contact_messages where id = ${message.id}::uuid
		`);
		expect(stored).toMatchObject({
			notification_status: 'sent',
			notification_claim_token: null,
			notification_attempts: 1
		});
	});

	it('reclaims a notification after its lease expires', async () => {
		const marker = uniqueMarker('reclaim');
		const [message] = await rowsOf<IdRow>(db`
			insert into contact_messages (category, message, reply_email, notification_status)
			values ('feature_request', ${submissionMessage}, ${marker}, 'pending')
			returning id
		`);
		createdMessageIds.push(message.id);

		const [firstClaim] = await rowsOf<ClaimRow>(db`
			select id, claim_token from claim_contact_notifications(1, ${message.id}::uuid)
		`);
		expect(firstClaim).toBeDefined();

		await db`
			update contact_messages
			set notification_claimed_until = clock_timestamp() - interval '1 second'
			where id = ${message.id}::uuid
		`;

		const [secondClaim] = await rowsOf<ClaimRow>(db`
			select id, claim_token, attempts from claim_contact_notifications(1, ${message.id}::uuid)
		`);
		expect(secondClaim).toBeDefined();
		expect(secondClaim.claim_token).not.toBe(firstClaim.claim_token);
		expect(secondClaim.attempts).toBe(2);

		const [stale] = await rowsOf<CompletedRow>(db`
			select complete_contact_notification(
				${message.id}::uuid,
				${firstClaim.claim_token}::uuid,
				'sent',
				null
			) as completed
		`);
		expect(stale.completed).toBe(false);
	});

	it('unlinks a message when its author deletes their account', async () => {
		const suffix = randomUUID().slice(0, 8);
		const [user] = await rowsOf<IdRow>(db`
			insert into users (name, email, password_hash)
			values (${`contact-${suffix}`}, ${`contact-${suffix}@example.invalid`}, 'x:y')
			returning id
		`);
		createdUserIds.push(user.id);

		const marker = uniqueMarker('account-delete');
		const rows = await submit({
			ipKey: uniqueKey('account-delete'),
			userId: user.id,
			replyEmail: marker
		});
		expect(rows[0].outcome).toBe('accepted');

		await db`delete from users where id = ${user.id}::uuid`;

		const [stored] = await rowsOf<StoredMessageRow>(db`
			select user_id, message from contact_messages where id = ${rows[0].message_id}::uuid
		`);
		expect(stored.user_id).toBe(null);
		expect(stored.message).toBe(submissionMessage);
	});
});
