import { randomUUID } from 'node:crypto';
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
	const createdUploadTokenHashes: string[] = [];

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
	interface AttachmentRow {
		mime_type: string;
		byte_size: number;
		data: string;
	}
	interface UploadOutcomeRow {
		outcome: string;
		retry_after_seconds: number | string | null;
	}
	interface ChunkOutcomeRow {
		outcome: string;
		sealed: boolean;
	}
	interface SessionRow {
		sealed: boolean;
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

	const uniqueUploadHash = () => {
		const hash = randomUUID().replaceAll('-', '');
		createdUploadTokenHashes.push(hash);
		return hash;
	};

	const startUpload = async (options: {
		tokenHash?: string;
		expectedSize: number;
		chunkCount: number;
		declaredMime?: string | null;
		ipKey?: string;
		limit?: number;
		windowSeconds?: number;
		expiresAt?: Date;
	}) => {
		const tokenHash = options.tokenHash ?? uniqueUploadHash();
		const uploadIpKey = options.ipKey ?? uniqueKey('contact-upload-ip');
		const expiresAt = options.expiresAt ?? new Date(Date.now() + 30 * 60 * 1000);
		const rows = await rowsOf<UploadOutcomeRow>(db`
			select outcome, retry_after_seconds
			from create_contact_upload_session(
				${tokenHash},
				${options.expectedSize},
				${options.chunkCount},
				${expiresAt},
				${options.declaredMime ?? null},
				${uploadIpKey},
				${options.limit ?? 5},
				${options.windowSeconds ?? 3600}
			)
		`);
		return { tokenHash, rows };
	};

	const storeChunk = async (tokenHash: string, index: number, byteLength: number, data: string) =>
		rowsOf<ChunkOutcomeRow>(db`
			select outcome, sealed
			from store_contact_upload_chunk(
				${tokenHash},
				${index},
				${byteLength},
				${data}
			)
		`);

	const submit = async (options: {
		ipKey: string;
		accountKey?: string | null;
		ipLimit?: number;
		accountLimit?: number;
		replyEmail?: string | null;
		userId?: string | null;
		notificationPending?: boolean;
		attachment?: { mimeType: string; byteSize: number; data?: string | null } | null;
		uploadTokenHash?: string | null;
	}) => {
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
				${options.attachment?.mimeType ?? null},
				${options.attachment?.byteSize ?? null},
				${options.attachment?.data ?? null},
				${options.uploadTokenHash ?? null}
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
		}
		for (const key of rateLimitKeys) {
			await db`delete from auth_rate_limits where key = ${key}`;
		}
		for (const userId of createdUserIds) {
			await db`delete from users where id = ${userId}::uuid`;
		}
		for (const tokenHash of createdUploadTokenHashes) {
			await db`delete from contact_upload_sessions where token_hash = ${tokenHash}`;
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

	it('unlinks a message but keeps its attachment when its author deletes their account', async () => {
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
			replyEmail: marker,
			attachment: { mimeType: 'image/png', byteSize: 6, data: 'YWJjZGVm' }
		});
		expect(rows[0].outcome).toBe('accepted');

		await db`delete from users where id = ${user.id}::uuid`;

		const [stored] = await rowsOf<StoredMessageRow>(db`
			select user_id, message from contact_messages where id = ${rows[0].message_id}::uuid
		`);
		expect(stored.user_id).toBe(null);
		expect(stored.message).toBe(submissionMessage);

		const [attachment] = await rowsOf<AttachmentRow>(db`
			select mime_type, byte_size, data
			from contact_message_attachments
			where contact_message_id = ${rows[0].message_id}::uuid
		`);
		expect(attachment).toEqual({
			mime_type: 'image/png',
			byte_size: 6,
			data: 'YWJjZGVm'
		});
	});

	it('stores a direct attachment in the same transaction as its message', async () => {
		const rows = await submit({
			ipKey: uniqueKey('direct-attachment'),
			attachment: { mimeType: 'image/png', byteSize: 6, data: 'YWJjZGVm' }
		});
		expect(rows[0].outcome).toBe('accepted');
		expect(rows[0].message_id).toBeTruthy();

		const [attachment] = await rowsOf<AttachmentRow>(db`
			select mime_type, byte_size, data
			from contact_message_attachments
			where contact_message_id = ${rows[0].message_id}::uuid
		`);
		expect(attachment).toEqual({
			mime_type: 'image/png',
			byte_size: 6,
			data: 'YWJjZGVm'
		});
	});

	it('seals, submits, and consumes a staged upload exactly once', async () => {
		const ipKey = uniqueKey('staged-submit');
		const { tokenHash, rows: started } = await startUpload({
			expectedSize: 6,
			chunkCount: 1,
			declaredMime: 'image/png'
		});
		expect(started).toHaveLength(1);
		expect(started[0].outcome).toBe('accepted');
		expect(started[0].retry_after_seconds).toBe(null);

		const stored = await storeChunk(tokenHash, 0, 6, 'YWJjZGVm');
		expect(stored).toEqual([{ outcome: 'ok', sealed: true }]);

		const [session] = await rowsOf<SessionRow>(db`
			select sealed from contact_upload_sessions where token_hash = ${tokenHash}
		`);
		expect(session.sealed).toBe(true);

		const submitted = await submit({
			ipKey,
			attachment: { mimeType: 'image/png', byteSize: 6, data: null },
			uploadTokenHash: tokenHash
		});
		expect(submitted[0].outcome).toBe('accepted');

		const [message] = await rowsOf<IdRow>(db`
			select id from contact_messages where id = ${submitted[0].message_id}::uuid
		`);
		expect(message.id).toBe(submitted[0].message_id);

		const [attachment] = await rowsOf<AttachmentRow>(db`
			select mime_type, byte_size, data
			from contact_message_attachments
			where contact_message_id = ${submitted[0].message_id}::uuid
		`);
		expect(attachment).toEqual({
			mime_type: 'image/png',
			byte_size: 6,
			data: 'YWJjZGVm'
		});

		const [remainingSession] = await rowsOf<CountRow>(db`
			select count(*)::int as count
			from contact_upload_sessions
			where token_hash = ${tokenHash}
		`);
		const [remainingChunks] = await rowsOf<CountRow>(db`
			select count(*)::int as count
			from contact_upload_chunks c
			where not exists (
				select 1 from contact_upload_sessions s where s.id = c.session_id
			)
		`);
		expect(remainingSession.count).toBe(0);
		expect(remainingChunks.count).toBe(0);

		const replay = await submit({
			ipKey,
			attachment: { mimeType: 'image/png', byteSize: 6, data: null },
			uploadTokenHash: tokenHash
		});
		expect(replay[0].outcome).toBe('upload_expired');
	});

	it('rejects duplicate, out-of-order, wrong-length, and post-seal chunks', async () => {
		const { tokenHash, rows: started } = await startUpload({
			expectedSize: 786432 + 3,
			chunkCount: 2
		});
		expect(started[0].outcome).toBe('accepted');

		expect(await storeChunk(tokenHash, 1, 3, 'QUFB')).toEqual([
			{ outcome: 'out_of_order', sealed: false }
		]);
		expect(await storeChunk(tokenHash, 0, 10, 'QUFB')).toEqual([
			{ outcome: 'invalid_chunk', sealed: false }
		]);
		expect(await storeChunk(tokenHash, 2, 3, 'QUFB')).toEqual([
			{ outcome: 'invalid_chunk', sealed: false }
		]);
		expect(await storeChunk(tokenHash, 0, 786432, 'chunk-zero')).toEqual([
			{ outcome: 'ok', sealed: false }
		]);
		expect(await storeChunk(tokenHash, 0, 786432, 'chunk-zero')).toEqual([
			{ outcome: 'conflict', sealed: false }
		]);
		expect(await storeChunk(tokenHash, 1, 2, 'QUFB')).toEqual([
			{ outcome: 'invalid_chunk', sealed: false }
		]);
		expect(await storeChunk(tokenHash, 1, 3, 'QUFB')).toEqual([{ outcome: 'ok', sealed: true }]);
		expect(await storeChunk(tokenHash, 1, 3, 'QUFB')).toEqual([
			{ outcome: 'conflict', sealed: true }
		]);
		expect(await storeChunk(tokenHash, 0, 786432, 'chunk-zero')).toEqual([
			{ outcome: 'conflict', sealed: true }
		]);
	});

	it('rejects mismatched staged MIME types and deletes expired sessions', async () => {
		const { tokenHash } = await startUpload({
			expectedSize: 6,
			chunkCount: 1,
			declaredMime: 'image/png'
		});
		expect(await storeChunk(tokenHash, 0, 6, 'YWJjZGVm')).toEqual([
			{ outcome: 'ok', sealed: true }
		]);
		const mismatch = await submit({
			ipKey: uniqueKey('staged-mismatch'),
			attachment: { mimeType: 'image/jpeg', byteSize: 6, data: null },
			uploadTokenHash: tokenHash
		});
		expect(mismatch[0].outcome).toBe('upload_invalid');

		const expiredHash = uniqueUploadHash();
		await db`
			insert into contact_upload_sessions
				(token_hash, expected_size, chunk_count, expires_at)
			values (${expiredHash}, 6, 1, clock_timestamp() - interval '1 minute')
		`;
		const expiredChunk = await storeChunk(expiredHash, 0, 6, 'YWJjZGVm');
		expect(expiredChunk).toEqual([{ outcome: 'expired', sealed: false }]);
		const [expiredCount] = await rowsOf<CountRow>(db`
			select count(*)::int as count
			from contact_upload_sessions
			where token_hash = ${expiredHash}
		`);
		expect(expiredCount.count).toBe(0);

		await expect(
			startUpload({
				expectedSize: 6,
				chunkCount: 1,
				declaredMime: 'image/svg+xml'
			})
		).rejects.toThrow();
	});

	it('cleans expired staged uploads opportunistically when a new upload starts', async () => {
		const oldHash = uniqueUploadHash();
		await db`
			insert into contact_upload_sessions
				(token_hash, expected_size, chunk_count, expires_at)
			values (${oldHash}, 6, 1, clock_timestamp() - interval '1 minute')
		`;
		const { rows } = await startUpload({ expectedSize: 6, chunkCount: 1 });
		expect(rows[0].outcome).toBe('accepted');
		const [oldCount] = await rowsOf<CountRow>(db`
			select count(*)::int as count
			from contact_upload_sessions
			where token_hash = ${oldHash}
		`);
		expect(oldCount.count).toBe(0);
	});

	it('rate-limits upload starts separately from message submissions', async () => {
		const uploadIpKey = uniqueKey('upload-ip-limit');
		const messageIpKey = uniqueKey('message-ip-separate');
		const results = (
			await Promise.all(
				Array.from({ length: 3 }, () =>
					startUpload({
						expectedSize: 6,
						chunkCount: 1,
						ipKey: uploadIpKey,
						limit: 2
					})
				)
			)
		).map((result) => result.rows[0]);

		expect(results.filter((row) => row.outcome === 'accepted')).toHaveLength(2);
		const limited = results.filter((row) => row.outcome === 'rate_limited');
		expect(limited).toHaveLength(1);
		expect(Number(limited[0].retry_after_seconds)).toBeGreaterThan(0);

		const [uploadBucket] = await rowsOf<AttemptsRow>(db`
			select attempts from auth_rate_limits where key = ${uploadIpKey}
		`);
		expect(uploadBucket.attempts).toBe(2);

		const submitted = await submit({ ipKey: messageIpKey, ipLimit: 1 });
		expect(submitted[0].outcome).toBe('accepted');
		const [messageBucket] = await rowsOf<AttemptsRow>(db`
			select attempts from auth_rate_limits where key = ${messageIpKey}
		`);
		expect(messageBucket.attempts).toBe(1);
	});

	it('does not consume message allowance for invalid or expired staged uploads', async () => {
		const ipKey = uniqueKey('invalid-upload-no-allowance');
		const missing = await submit({
			ipKey,
			ipLimit: 1,
			attachment: { mimeType: 'image/png', byteSize: 6, data: null },
			uploadTokenHash: uniqueUploadHash()
		});
		expect(missing[0].outcome).toBe('upload_expired');

		const accepted = await submit({ ipKey, ipLimit: 1 });
		expect(accepted[0].outcome).toBe('accepted');
		const [bucket] = await rowsOf<AttemptsRow>(db`
			select attempts from auth_rate_limits where key = ${ipKey}
		`);
		expect(bucket.attempts).toBe(1);
	});

	it('keeps a sealed staged upload retryable when the message is rate limited', async () => {
		const ipKey = uniqueKey('staged-rate-limit');
		const { tokenHash } = await startUpload({ expectedSize: 6, chunkCount: 1 });
		expect(await storeChunk(tokenHash, 0, 6, 'YWJjZGVm')).toEqual([
			{ outcome: 'ok', sealed: true }
		]);

		const first = await submit({ ipKey, ipLimit: 1 });
		expect(first[0].outcome).toBe('accepted');

		const limited = await submit({
			ipKey,
			ipLimit: 1,
			attachment: { mimeType: 'image/png', byteSize: 6, data: null },
			uploadTokenHash: tokenHash
		});
		expect(limited[0].outcome).toBe('rate_limited');

		const [session] = await rowsOf<SessionRow>(db`
			select sealed from contact_upload_sessions where token_hash = ${tokenHash}
		`);
		expect(session.sealed).toBe(true);

		await db`delete from auth_rate_limits where key = ${ipKey}`;
		const retried = await submit({
			ipKey,
			ipLimit: 1,
			attachment: { mimeType: 'image/png', byteSize: 6, data: null },
			uploadTokenHash: tokenHash
		});
		expect(retried[0].outcome).toBe('accepted');
	});

	it('preserves attachments across failed notification attempts and retries', async () => {
		const marker = uniqueMarker('notification-attachment');
		const [message] = await rowsOf<IdRow>(db`
			insert into contact_messages (category, message, reply_email, notification_status)
			values ('bug_report', ${submissionMessage}, ${marker}, 'pending')
			returning id
		`);
		createdMessageIds.push(message.id);
		await db`
			insert into contact_message_attachments
				(contact_message_id, mime_type, byte_size, data)
			values (${message.id}::uuid, 'image/png', 6, 'YWJjZGVm')
		`;

		const [firstClaim] = await rowsOf<ClaimRow>(db`
			select id, claim_token, attempts
			from claim_contact_notifications(1, ${message.id}::uuid)
		`);
		const [failed] = await rowsOf<CompletedRow>(db`
			select complete_contact_notification(
				${message.id}::uuid,
				${firstClaim.claim_token}::uuid,
				'failed',
				'http_503'
			) as completed
		`);
		expect(failed.completed).toBe(true);

		const [afterFailure] = await rowsOf<StoredMessageRow>(db`
			select notification_status, notification_claim_token, notification_attempts,
				user_id, message
			from contact_messages where id = ${message.id}::uuid
		`);
		expect(afterFailure.notification_status).toBe('failed');
		expect(afterFailure.notification_claim_token).toBe(null);

		const [attachmentAfterFailure] = await rowsOf<AttachmentRow>(db`
			select mime_type, byte_size, data
			from contact_message_attachments
			where contact_message_id = ${message.id}::uuid
		`);
		expect(attachmentAfterFailure.data).toBe('YWJjZGVm');

		const [secondClaim] = await rowsOf<ClaimRow>(db`
			select id, claim_token, attempts
			from claim_contact_notifications(1, ${message.id}::uuid)
		`);
		expect(secondClaim.attempts).toBe(2);
		const [sent] = await rowsOf<CompletedRow>(db`
			select complete_contact_notification(
				${message.id}::uuid,
				${secondClaim.claim_token}::uuid,
				'sent',
				null
			) as completed
		`);
		expect(sent.completed).toBe(true);

		const [attachmentAfterSent] = await rowsOf<AttachmentRow>(db`
			select mime_type, byte_size, data
			from contact_message_attachments
			where contact_message_id = ${message.id}::uuid
		`);
		expect(attachmentAfterSent.data).toBe('YWJjZGVm');
	});
});
