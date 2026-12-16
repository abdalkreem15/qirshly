import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { neon } from '@neondatabase/serverless';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * Exercises reply-email verification against a real database. Skipped when no
 * database URL is configured, matching the other integration suites.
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

describe.skipIf(!sql)('contact email verification database functions', () => {
	const db = sql as NonNullable<typeof sql>;
	const createdEmails: string[] = [];
	const createdMessageIds: string[] = [];
	const rateLimitKeys: string[] = [];

	const message = 'This message is long enough to satisfy the database constraint.';

	interface IssuedRow {
		outcome: string;
		retry_after_seconds: number | null;
	}
	interface VerifiedRow {
		outcome: string;
		email: string | null;
	}
	interface SubmissionRow {
		outcome: string;
		message_id: string | null;
		retry_after_seconds: number | null;
	}
	interface VerificationRecord {
		token_hash: string;
		consumed_at: string | null;
		proof_hash: string | null;
		proof_expires_at: string | null;
	}
	interface CountRow {
		count: number;
	}
	interface AttemptsRow {
		attempts: number;
	}
	interface VerifiedMessageRow {
		reply_email: string | null;
		reply_email_verified_at: string | null;
	}

	const rowsOf = async <T>(query: Promise<unknown>): Promise<T[]> => (await query) as T[];

	const uniqueEmail = (label: string): string => {
		const email = `${label}-${randomUUID()}@example.invalid`;
		createdEmails.push(email);
		return email;
	};

	const uniqueKey = (label: string): string => {
		const key = `${label}-${randomUUID()}`;
		rateLimitKeys.push(key);
		return key;
	};

	const uniqueHash = (): string => randomBytes(32).toString('hex');

	const issue = async (options: {
		email: string;
		tokenHash: string;
		ipKey: string;
		emailKey: string;
		ipLimit?: number;
		emailLimit?: number;
	}) =>
		rowsOf<IssuedRow>(db`
			select outcome, retry_after_seconds
			from issue_contact_email_verification(
				${options.email},
				${options.tokenHash},
				${options.ipKey},
				${options.emailKey},
				${options.ipLimit ?? 10},
				${3600},
				${options.emailLimit ?? 3},
				${900},
				${1800}
			)
		`);

	const verify = async (tokenHash: string, proofHash: string) =>
		rowsOf<VerifiedRow>(db`
			select outcome, email
			from verify_contact_email_token(${tokenHash}, ${proofHash}, ${1800})
		`);

	const submit = async (options: {
		email: string | null;
		proofHash: string | null;
		ipKey: string;
	}) => {
		const rows = await rowsOf<SubmissionRow>(db`
			select outcome, message_id, retry_after_seconds
			from submit_contact_message(
				'bug_report',
				${message},
				${options.email},
				${null}::uuid,
				${options.ipKey},
				${null},
				${10},
				${3600},
				${5},
				${86400},
				${false},
				${options.proofHash}
			)
		`);
		for (const row of rows) {
			if (row.message_id) createdMessageIds.push(row.message_id);
		}
		return rows;
	};

	afterAll(async () => {
		for (const email of createdEmails) {
			await db`delete from contact_messages where reply_email = ${email}`;
			await db`delete from contact_email_verifications where email = ${email}`;
		}
		for (const id of createdMessageIds) {
			await db`delete from contact_messages where id = ${id}::uuid`;
		}
		for (const key of rateLimitKeys) {
			await db`delete from auth_rate_limits where key = ${key}`;
		}
	});

	it('stores only token hashes and verifies a valid link exactly once', async () => {
		const email = uniqueEmail('verify-once');
		const tokenHash = uniqueHash();
		const proofHash = uniqueHash();
		const rawToken = `raw-secret-${uniqueHash()}`;
		const ipKey = uniqueKey('verify-ip');
		const emailKey = uniqueKey('verify-email');

		const issued = await issue({ email, tokenHash, ipKey, emailKey });
		expect(issued[0].outcome).toBe('issued');

		const [stored] = await rowsOf<VerificationRecord>(db`
			select token_hash, consumed_at, proof_hash, proof_expires_at
			from contact_email_verifications
			where email = ${email}
		`);
		expect(stored.token_hash).toBe(tokenHash);
		expect(stored.token_hash).not.toBe(rawToken);
		expect(stored.consumed_at).toBe(null);
		expect(stored.proof_hash).toBe(null);

		const verified = await verify(tokenHash, proofHash);
		expect(verified[0]).toEqual({ outcome: 'verified', email });

		const [consumed] = await rowsOf<VerificationRecord>(db`
			select token_hash, consumed_at, proof_hash, proof_expires_at
			from contact_email_verifications
			where email = ${email}
		`);
		expect(consumed.consumed_at).not.toBe(null);
		expect(consumed.proof_hash).toBe(proofHash);
		expect(consumed.proof_expires_at).not.toBe(null);

		const reused = await verify(tokenHash, uniqueHash());
		expect(reused[0].outcome).toBe('invalid');
	});

	it('replaces an earlier pending link when a new one is issued', async () => {
		const email = uniqueEmail('supersede');
		const oldTokenHash = uniqueHash();
		const newTokenHash = uniqueHash();
		const ipKey = uniqueKey('supersede-ip');
		const emailKey = uniqueKey('supersede-email');

		expect((await issue({ email, tokenHash: oldTokenHash, ipKey, emailKey }))[0].outcome).toBe(
			'issued'
		);
		expect((await issue({ email, tokenHash: newTokenHash, ipKey, emailKey }))[0].outcome).toBe(
			'issued'
		);

		expect((await verify(oldTokenHash, uniqueHash()))[0].outcome).toBe('invalid');
		expect((await verify(newTokenHash, uniqueHash()))[0].outcome).toBe('verified');
	});

	it('rejects and cleans up expired verification links', async () => {
		const email = uniqueEmail('expired-link');
		const tokenHash = uniqueHash();
		const ipKey = uniqueKey('expired-ip');
		const emailKey = uniqueKey('expired-email');

		expect((await issue({ email, tokenHash, ipKey, emailKey }))[0].outcome).toBe('issued');
		await db`
			update contact_email_verifications
			set
				created_at = clock_timestamp() - interval '1 hour',
				expires_at = clock_timestamp() - interval '1 second'
			where token_hash = ${tokenHash}
		`;

		expect((await verify(tokenHash, uniqueHash()))[0].outcome).toBe('invalid');

		const [remaining] = await rowsOf<CountRow>(db`
			select count(*)::int as count
			from contact_email_verifications
			where email = ${email}
		`);
		expect(remaining.count).toBe(0);
	});

	it('rate limits verification issuance per IP without consuming denied attempts', async () => {
		const email = uniqueEmail('rate-ip');
		const ipKey = uniqueKey('rate-ip');
		const emailKey = uniqueKey('rate-email');

		const results = (
			await Promise.all(
				Array.from({ length: 4 }, () =>
					issue({
						email,
						tokenHash: uniqueHash(),
						ipKey,
						emailKey,
						ipLimit: 2,
						emailLimit: 10
					})
				)
			)
		).map((rows) => rows[0]);

		expect(results.filter((row) => row.outcome === 'issued')).toHaveLength(2);
		const denied = results.filter((row) => row.outcome === 'rate_limited');
		expect(denied).toHaveLength(2);
		expect(denied.every((row) => Number(row.retry_after_seconds) > 0)).toBe(true);

		const [bucket] = await rowsOf<AttemptsRow>(db`
			select attempts from auth_rate_limits where key = ${ipKey}
		`);
		expect(bucket.attempts).toBe(2);
	});

	it('rate limits verification issuance per email address', async () => {
		const email = uniqueEmail('rate-email');
		const ipKey = uniqueKey('rate-email-ip');
		const emailKey = uniqueKey('rate-email-key');

		const results = (
			await Promise.all(
				Array.from({ length: 3 }, () =>
					issue({
						email,
						tokenHash: uniqueHash(),
						ipKey,
						emailKey,
						ipLimit: 10,
						emailLimit: 1
					})
				)
			)
		).map((rows) => rows[0]);

		expect(results.filter((row) => row.outcome === 'issued')).toHaveLength(1);
		expect(results.filter((row) => row.outcome === 'rate_limited')).toHaveLength(2);
	});

	it('keeps the no-email submission path working without verification data', async () => {
		const ipKey = uniqueKey('submit-no-email');
		const rows = await submit({ email: null, proofHash: null, ipKey });
		expect(rows[0].outcome).toBe('accepted');
		expect(rows[0].message_id).toBeTruthy();

		const [stored] = await rowsOf<VerifiedMessageRow>(db`
			select reply_email, reply_email_verified_at
			from contact_messages
			where id = ${rows[0].message_id}::uuid
		`);
		expect(stored.reply_email).toBe(null);
		expect(stored.reply_email_verified_at).toBe(null);
	});

	it('rejects unverified email submissions without consuming the rate limit', async () => {
		const email = uniqueEmail('unverified-submit');
		const ipKey = uniqueKey('unverified-submit-ip');

		const missingProof = await submit({ email, proofHash: null, ipKey });
		expect(missingProof[0].outcome).toBe('email_unverified');

		const wrongProof = await submit({ email, proofHash: uniqueHash(), ipKey });
		expect(wrongProof[0].outcome).toBe('email_unverified');

		const [bucket] = await rowsOf<CountRow>(db`
			select count(*)::int as count from auth_rate_limits where key = ${ipKey}
		`);
		expect(bucket.count).toBe(0);

		const [messages] = await rowsOf<CountRow>(db`
			select count(*)::int as count from contact_messages where reply_email = ${email}
		`);
		expect(messages.count).toBe(0);
	});

	it('stores the verified reply email and consumes its proof atomically', async () => {
		const email = uniqueEmail('verified-submit');
		const tokenHash = uniqueHash();
		const proofHash = uniqueHash();
		const ipKey = uniqueKey('verified-submit-ip');
		const emailKey = uniqueKey('verified-submit-email');

		expect((await issue({ email, tokenHash, ipKey, emailKey }))[0].outcome).toBe('issued');
		expect((await verify(tokenHash, proofHash))[0].outcome).toBe('verified');

		const accepted = await submit({ email, proofHash, ipKey });
		expect(accepted[0].outcome).toBe('accepted');

		const [stored] = await rowsOf<VerifiedMessageRow>(db`
			select reply_email, reply_email_verified_at
			from contact_messages
			where id = ${accepted[0].message_id}::uuid
		`);
		expect(stored.reply_email).toBe(email);
		expect(stored.reply_email_verified_at).not.toBe(null);

		const [remaining] = await rowsOf<CountRow>(db`
			select count(*)::int as count
			from contact_email_verifications
			where email = ${email}
		`);
		expect(remaining.count).toBe(0);

		const replayKey = uniqueKey('verified-submit-replay');
		const replay = await submit({ email, proofHash, ipKey: replayKey });
		expect(replay[0].outcome).toBe('email_unverified');

		const [replayBucket] = await rowsOf<CountRow>(db`
			select count(*)::int as count from auth_rate_limits where key = ${replayKey}
		`);
		expect(replayBucket.count).toBe(0);
	});

	it('cleans up expired pending links and expired proofs', async () => {
		const pendingEmail = uniqueEmail('cleanup-pending');
		const expiredProofEmail = uniqueEmail('cleanup-proof');
		const activeProofEmail = uniqueEmail('cleanup-active');
		const ipKey = uniqueKey('cleanup-ip');
		const emailKey = uniqueKey('cleanup-email');

		for (const email of [pendingEmail, expiredProofEmail, activeProofEmail]) {
			expect(
				(
					await issue({
						email,
						tokenHash: uniqueHash(),
						ipKey,
						emailKey,
						ipLimit: 10,
						emailLimit: 10
					})
				)[0].outcome
			).toBe('issued');
		}

		await db`delete from auth_rate_limits where key in (${ipKey}, ${emailKey})`;
		await db`
			update contact_email_verifications
			set
				created_at = clock_timestamp() - interval '1 hour',
				expires_at = clock_timestamp() - interval '1 minute'
			where email = ${pendingEmail}
		`;
		await db`
			update contact_email_verifications
			set
				consumed_at = clock_timestamp() - interval '2 hours',
				proof_hash = ${uniqueHash()},
				proof_expires_at = clock_timestamp() - interval '1 hour'
			where email = ${expiredProofEmail}
		`;
		await db`
			update contact_email_verifications
			set
				consumed_at = clock_timestamp(),
				proof_hash = ${uniqueHash()},
				proof_expires_at = clock_timestamp() + interval '30 minutes'
			where email = ${activeProofEmail}
		`;

		await db`select cleanup_contact_email_verifications()`;

		const rows = await rowsOf<{ email: string }>(db`
			select email
			from contact_email_verifications
			where email in (${pendingEmail}, ${expiredProofEmail}, ${activeProofEmail})
		`);
		expect(rows.map((row) => row.email)).toEqual([activeProofEmail]);
	});
});
