import { sql } from 'drizzle-orm';
import type { ContactCategory } from '#lib/contact.js';
import {
	CONTACT_ACCOUNT_RATE_LIMIT,
	CONTACT_IP_RATE_LIMIT,
	createContactRateLimitKeys
} from '#lib/server/auth-rate-limit.js';
import type { ValidatedContactAttachment } from '#lib/server/contact-attachment.js';
import { db } from '#lib/server/db/index.js';

export interface SubmitContactMessageInput {
	category: ContactCategory;
	message: string;
	replyEmail: string | null;
	userId: string | null;
	clientAddress: string;
	notificationPending: boolean;
	attachment: ValidatedContactAttachment | null;
	/** SHA-256 hash of a staged upload token; null for direct/no attachments. */
	uploadTokenHash: string | null;
}

export type SubmitContactMessageResult =
	| { outcome: 'accepted'; messageId: string }
	| { outcome: 'rate_limited'; retryAfterSeconds: number }
	| { outcome: 'upload_expired' }
	| { outcome: 'upload_invalid' };

interface SubmitContactMessageRow {
	outcome: string;
	message_id: string | null;
	retry_after_seconds: number | string | null;
}

/**
 * Atomically validates any staged upload, enforces both rate limits, and
 * stores the message and attachment in one database statement. A failed or
 * invalid insert rolls back the rate-limit updates with the rest of the work.
 */
export const submitContactMessage = async (
	input: SubmitContactMessageInput
): Promise<SubmitContactMessageResult> => {
	const { ipKey, accountKey } = createContactRateLimitKeys(input.clientAddress, input.userId);
	const stagedUpload = input.uploadTokenHash !== null;
	const attachment = input.attachment;

	const result = await db.execute(sql`
		SELECT outcome, message_id, retry_after_seconds
		FROM submit_contact_message(
			${input.category},
			${input.message},
			${input.replyEmail},
			${input.userId}::uuid,
			${ipKey},
			${accountKey},
			${CONTACT_IP_RATE_LIMIT.limit},
			${CONTACT_IP_RATE_LIMIT.windowSeconds},
			${CONTACT_ACCOUNT_RATE_LIMIT.limit},
			${CONTACT_ACCOUNT_RATE_LIMIT.windowSeconds},
			${input.notificationPending},
			${attachment?.mimeType ?? null},
			${attachment?.byteSize ?? null},
			${stagedUpload ? null : (attachment?.data ?? null)},
			${input.uploadTokenHash}
		)
	`);

	const row = result.rows[0] as unknown as SubmitContactMessageRow | undefined;
	if (!row) throw new Error('Contact submission returned no result.');

	if (row.outcome === 'rate_limited') {
		return {
			outcome: 'rate_limited',
			retryAfterSeconds: Math.max(1, Number(row.retry_after_seconds) || 1)
		};
	}

	if (row.outcome === 'upload_expired') return { outcome: 'upload_expired' };
	if (row.outcome === 'upload_invalid') return { outcome: 'upload_invalid' };

	if (row.outcome === 'accepted' && row.message_id) {
		return { outcome: 'accepted', messageId: row.message_id };
	}

	throw new Error('Contact submission returned an unexpected result.');
};
