import { sql } from 'drizzle-orm';
import type { ContactCategory } from '#lib/contact.js';
import {
	CONTACT_ACCOUNT_RATE_LIMIT,
	CONTACT_IP_RATE_LIMIT,
	createContactRateLimitKeys
} from '#lib/server/auth-rate-limit.js';
import { db } from '#lib/server/db/index.js';

export interface SubmitContactMessageInput {
	category: ContactCategory;
	message: string;
	replyEmail: string | null;
	replyEmailProofHash: string | null;
	userId: string | null;
	clientAddress: string;
	notificationPending: boolean;
}

export type SubmitContactMessageResult =
	| { outcome: 'accepted'; messageId: string }
	| { outcome: 'rate_limited'; retryAfterSeconds: number }
	| { outcome: 'email_unverified' };

interface SubmitContactMessageRow {
	outcome: string;
	message_id: string | null;
	retry_after_seconds: number | string | null;
}

/**
 * Atomically enforces both rate limits and stores the message. The database
 * function is the only write path, so the user ID always comes from the
 * server-side session and a rate-limited or failed insert cannot be observed
 * as a successful attempt.
 */
export const submitContactMessage = async (
	input: SubmitContactMessageInput
): Promise<SubmitContactMessageResult> => {
	const { ipKey, accountKey } = createContactRateLimitKeys(input.clientAddress, input.userId);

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
			${input.replyEmailProofHash}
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

	if (row.outcome === 'email_unverified') {
		return { outcome: 'email_unverified' };
	}

	if (row.outcome === 'accepted' && row.message_id) {
		return { outcome: 'accepted', messageId: row.message_id };
	}

	throw new Error('Contact submission returned an unexpected result.');
};
