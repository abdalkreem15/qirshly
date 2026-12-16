import { createHash, randomBytes } from 'node:crypto';
import { asc, eq, sql } from 'drizzle-orm';
import {
	CONTACT_ATTACHMENT_CHUNK_BYTES,
	CONTACT_UPLOAD_TOKEN_PATTERN,
	MAX_CONTACT_ATTACHMENT_BYTES,
	getContactUploadChunkCount,
	type ContactAttachmentMimeType
} from '#lib/contact-attachment.js';
import {
	CONTACT_UPLOAD_RATE_LIMIT,
	createContactUploadRateLimitKey
} from '#lib/server/auth-rate-limit.js';
import { validateContactAttachmentBase64 } from '#lib/server/contact-attachment.js';
import { db } from '#lib/server/db/index.js';
import { contactUploadChunks, contactUploadSessions } from '#lib/server/db/schema.js';

export const CONTACT_UPLOAD_TTL_MS = 30 * 60 * 1000;

export const hashContactUploadToken = (token: string): string =>
	createHash('sha256').update(token).digest('hex');

export type StartContactUploadResult =
	| { ok: true; token: string; chunkSize: number; chunkCount: number }
	| { ok: false; reason: 'rate_limited'; retryAfterSeconds: number };

interface UploadRateLimitRow {
	outcome: string;
	retry_after_seconds: number | string | null;
}

export const startContactUpload = async (
	expectedSize: number,
	clientAddress: string,
	declaredMime: ContactAttachmentMimeType | null = null
): Promise<StartContactUploadResult> => {
	if (
		!Number.isInteger(expectedSize) ||
		expectedSize < 1 ||
		expectedSize > MAX_CONTACT_ATTACHMENT_BYTES
	) {
		throw new Error('Invalid contact upload size.');
	}

	const token = randomBytes(32).toString('base64url');
	const tokenHash = hashContactUploadToken(token);
	const chunkCount = getContactUploadChunkCount(expectedSize);
	const expiresAt = new Date(Date.now() + CONTACT_UPLOAD_TTL_MS);
	const ipKey = createContactUploadRateLimitKey(clientAddress);

	const result = await db.execute(sql`
		SELECT outcome, retry_after_seconds
		FROM create_contact_upload_session(
			${tokenHash},
			${expectedSize},
			${chunkCount},
			${expiresAt},
			${declaredMime},
			${ipKey},
			${CONTACT_UPLOAD_RATE_LIMIT.limit},
			${CONTACT_UPLOAD_RATE_LIMIT.windowSeconds}
		)
	`);

	const row = result.rows[0] as unknown as UploadRateLimitRow | undefined;
	if (!row) throw new Error('Contact upload start returned no result.');

	if (row.outcome === 'rate_limited') {
		return {
			ok: false,
			reason: 'rate_limited',
			retryAfterSeconds: Math.max(1, Number(row.retry_after_seconds) || 1)
		};
	}
	if (row.outcome !== 'accepted') {
		throw new Error('Contact upload start returned an unexpected result.');
	}

	return { ok: true, token, chunkSize: CONTACT_ATTACHMENT_CHUNK_BYTES, chunkCount };
};

export type StoreContactUploadChunkResult =
	| { ok: true; sealed: boolean }
	| {
			ok: false;
			reason: 'invalid_token' | 'expired' | 'invalid_chunk' | 'out_of_order' | 'conflict';
	  };

interface StoreChunkRow {
	outcome: string;
	sealed: boolean;
}

export const storeContactUploadChunk = async (
	token: string,
	index: number,
	bytes: Uint8Array
): Promise<StoreContactUploadChunkResult> => {
	if (!CONTACT_UPLOAD_TOKEN_PATTERN.test(token)) {
		return { ok: false, reason: 'invalid_token' };
	}

	const tokenHash = hashContactUploadToken(token);
	const data = Buffer.from(bytes).toString('base64');
	const result = await db.execute(sql`
		SELECT outcome, sealed
		FROM store_contact_upload_chunk(
			${tokenHash},
			${index},
			${bytes.byteLength},
			${data}
		)
	`);

	const row = result.rows[0] as unknown as StoreChunkRow | undefined;
	if (!row) throw new Error('Contact upload chunk returned no result.');

	if (row.outcome === 'ok') return { ok: true, sealed: row.sealed === true };

	if (
		row.outcome === 'invalid_token' ||
		row.outcome === 'expired' ||
		row.outcome === 'invalid_chunk' ||
		row.outcome === 'out_of_order' ||
		row.outcome === 'conflict'
	) {
		return { ok: false, reason: row.outcome };
	}

	throw new Error('Contact upload chunk returned an unexpected result.');
};

export interface LoadedContactUploadAttachment {
	mimeType: ContactAttachmentMimeType;
	byteSize: number;
	data: string;
}

export type LoadContactUploadResult =
	| { ok: true; attachment: LoadedContactUploadAttachment; tokenHash: string }
	| {
			ok: false;
			errorCode:
				| 'contact.errors.attachmentExpired'
				| 'contact.errors.attachmentUnsupported'
				| 'contact.errors.attachmentTooLarge'
				| 'contact.errors.attachmentEmpty';
	  };

export const deleteContactUploadByHash = async (tokenHash: string): Promise<void> => {
	await db.delete(contactUploadSessions).where(eq(contactUploadSessions.tokenHash, tokenHash));
};

export const loadContactUpload = async (token: string): Promise<LoadContactUploadResult> => {
	if (!CONTACT_UPLOAD_TOKEN_PATTERN.test(token)) {
		return { ok: false, errorCode: 'contact.errors.attachmentExpired' };
	}

	const tokenHash = hashContactUploadToken(token);
	const [session] = await db
		.select()
		.from(contactUploadSessions)
		.where(eq(contactUploadSessions.tokenHash, tokenHash))
		.limit(1);

	if (!session || !session.sealed || session.expiresAt.getTime() <= Date.now()) {
		return { ok: false, errorCode: 'contact.errors.attachmentExpired' };
	}

	const chunks = await db
		.select({
			chunkIndex: contactUploadChunks.chunkIndex,
			byteLength: contactUploadChunks.byteLength,
			data: contactUploadChunks.data
		})
		.from(contactUploadChunks)
		.where(eq(contactUploadChunks.sessionId, session.id))
		.orderBy(asc(contactUploadChunks.chunkIndex));

	if (chunks.length !== session.chunkCount) {
		return { ok: false, errorCode: 'contact.errors.attachmentExpired' };
	}

	let totalBytes = 0;
	for (const [index, chunk] of chunks.entries()) {
		if (chunk.chunkIndex !== index || chunk.byteLength < 1) {
			return { ok: false, errorCode: 'contact.errors.attachmentExpired' };
		}
		totalBytes += chunk.byteLength;
	}
	if (totalBytes !== session.expectedSize) {
		return { ok: false, errorCode: 'contact.errors.attachmentExpired' };
	}

	const combined = chunks.map((chunk) => chunk.data).join('');
	const validation = validateContactAttachmentBase64(combined, session.declaredMime);
	if (!validation.ok) {
		await deleteContactUploadByHash(tokenHash);
		return { ok: false, errorCode: validation.errorCode };
	}

	return { ok: true, attachment: validation.attachment, tokenHash };
};

export const cleanupExpiredContactUploads = async (): Promise<number> => {
	const result = await db.execute(sql`
		DELETE FROM contact_upload_sessions
		WHERE id IN (
			SELECT id
			FROM contact_upload_sessions
			WHERE expires_at <= clock_timestamp()
			FOR UPDATE SKIP LOCKED
		)
		RETURNING id
	`);
	return result.rows.length;
};
