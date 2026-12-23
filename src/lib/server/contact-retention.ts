import { sql } from 'drizzle-orm';
import {
	DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS,
	getContactMessageRetentionCutoff
} from '#lib/contact-retention.js';
import { db } from '#lib/server/db/index.js';

/**
 * Deletes contact messages older than the retention window. Attachments are
 * removed by the foreign-key cascade, and messages with an active notification
 * claim are skipped so an in-flight delivery is never pulled out from under a
 * worker. Returns the number of deleted messages.
 */
export const cleanupExpiredContactMessages = async (
	retentionDays: number = DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS
): Promise<number> => {
	const cutoff = getContactMessageRetentionCutoff(retentionDays);

	const result = await db.execute(sql`
		DELETE FROM contact_messages
		WHERE id IN (
			SELECT id
			FROM contact_messages
			WHERE created_at <= ${cutoff}
				AND (
					notification_claimed_until IS NULL
					OR notification_claimed_until <= clock_timestamp()
				)
			FOR UPDATE SKIP LOCKED
		)
		RETURNING id
	`);

	return result.rows.length;
};
