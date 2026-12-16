import {
	CONTACT_ADMIN_EMAILS,
	CONTACT_EMAIL_FROM,
	CONTACT_EMAIL_TO,
	RESEND_API_KEY
} from '$app/env/private';
import { eq, sql } from 'drizzle-orm';
import { isContactCategory } from '#lib/contact.js';
import type { ContactAttachmentMimeType } from '#lib/contact-attachment.js';
import { isContactRetryAdmin } from '#lib/server/contact-admin.js';
import { validateContactAttachmentBase64 } from '#lib/server/contact-attachment.js';
import {
	parseContactEmailConfig,
	sendContactEmail,
	type ContactEmailConfig
} from '#lib/server/contact-email.js';
import { db } from '#lib/server/db/index.js';
import { contactMessageAttachments } from '#lib/server/db/schema.js';

interface ClaimedContactNotificationRow {
	id: string;
	claim_token: string;
	category: string;
	message: string;
	reply_email: string | null;
	user_id: string | null;
	attempts: number | string;
}

interface ClaimedContactNotification {
	id: string;
	claimToken: string;
	category: string;
	message: string;
	replyEmail: string | null;
	userId: string | null;
}

export interface ContactNotificationRetryResult {
	configured: boolean;
	claimed: number;
	sent: number;
	failed: number;
	errors: number;
}

let invalidConfigWarningShown = false;

/**
 * True for signed-in operator accounts allowed to trigger notification
 * retries from the contact page. Matches CONTACT_ADMIN_EMAILS when set, or
 * otherwise the notification recipients in CONTACT_EMAIL_TO.
 */
export const isContactNotificationAdmin = (email: string | null | undefined): boolean =>
	isContactRetryAdmin(email, CONTACT_ADMIN_EMAILS, CONTACT_EMAIL_TO);

/**
 * Returns the Resend configuration, or null when notifications are disabled.
 * Partial or invalid configuration logs a clear operator warning but never
 * prevents the authoritative database inbox from accepting messages.
 */
export const getContactNotificationConfig = (): ContactEmailConfig | null => {
	const parsed = parseContactEmailConfig({
		apiKey: RESEND_API_KEY,
		from: CONTACT_EMAIL_FROM,
		to: CONTACT_EMAIL_TO
	});

	if (parsed.status === 'disabled') return null;

	if (parsed.status === 'invalid') {
		if (!invalidConfigWarningShown) {
			invalidConfigWarningShown = true;
			console.error(`Contact email notifications are disabled: ${parsed.message}`);
		}
		return null;
	}

	return parsed.config;
};

const claimContactNotifications = async (
	limit: number,
	messageId: string | null
): Promise<ClaimedContactNotification[]> => {
	const result = await db.execute(sql`
		SELECT id, claim_token, category, message, reply_email, user_id, attempts
		FROM claim_contact_notifications(${limit}, ${messageId}::uuid)
	`);

	return (result.rows as unknown as ClaimedContactNotificationRow[]).map((row) => ({
		id: row.id,
		claimToken: row.claim_token,
		category: row.category,
		message: row.message,
		replyEmail: row.reply_email,
		userId: row.user_id
	}));
};

const completeContactNotification = async (
	entry: Pick<ClaimedContactNotification, 'id' | 'claimToken'>,
	status: 'sent' | 'failed',
	errorCode: string | null
): Promise<boolean> => {
	const result = await db.execute(sql`
		SELECT complete_contact_notification(
			${entry.id}::uuid,
			${entry.claimToken}::uuid,
			${status},
			${errorCode}
		) AS completed
	`);

	return result.rows[0]?.completed === true;
};

type NotificationAttachmentResult =
	| {
			ok: true;
			attachment: {
				mimeType: ContactAttachmentMimeType;
				byteSize: number;
				data: string;
			} | null;
	  }
	| { ok: false };

const loadNotificationAttachment = async (
	messageId: string
): Promise<NotificationAttachmentResult> => {
	try {
		const [row] = await db
			.select({
				mimeType: contactMessageAttachments.mimeType,
				byteSize: contactMessageAttachments.byteSize,
				data: contactMessageAttachments.data
			})
			.from(contactMessageAttachments)
			.where(eq(contactMessageAttachments.contactMessageId, messageId))
			.limit(1);

		if (!row) return { ok: true, attachment: null };
		const validation = validateContactAttachmentBase64(row.data, row.mimeType);
		if (!validation.ok || validation.attachment.byteSize !== row.byteSize) {
			return { ok: false };
		}
		return {
			ok: true,
			attachment: {
				mimeType: validation.attachment.mimeType,
				byteSize: validation.attachment.byteSize,
				data: validation.attachment.data
			}
		};
	} catch (error) {
		console.error('Contact notification attachment could not be loaded.', {
			messageId,
			errorName: error instanceof Error ? error.name : 'unknown'
		});
		return { ok: false };
	}
};

const deliverClaimedNotification = async (
	config: ContactEmailConfig,
	entry: ClaimedContactNotification
): Promise<'sent' | 'failed'> => {
	if (!isContactCategory(entry.category)) {
		await finalizeClaim(entry, 'failed', 'invalid_record');
		return 'failed';
	}

	const attachmentResult = await loadNotificationAttachment(entry.id);
	if (!attachmentResult.ok) {
		await finalizeClaim(entry, 'failed', 'attachment_unavailable');
		return 'failed';
	}

	const result = await sendContactEmail(config, {
		id: entry.id,
		category: entry.category,
		message: entry.message,
		replyEmail: entry.replyEmail,
		userId: entry.userId,
		attachment: attachmentResult.attachment
	});

	if (result.ok) {
		await finalizeClaim(entry, 'sent', null);
		return 'sent';
	}

	console.error('Contact notification delivery failed.', {
		messageId: entry.id,
		errorCode: result.errorCode
	});
	await finalizeClaim(entry, 'failed', result.errorCode);
	return 'failed';
};

const finalizeClaim = async (
	entry: Pick<ClaimedContactNotification, 'id' | 'claimToken'>,
	status: 'sent' | 'failed',
	errorCode: string | null
): Promise<void> => {
	const completed = await completeContactNotification(entry, status, errorCode);
	if (!completed) {
		console.error('Contact notification claim was lost before completion.', {
			messageId: entry.id
		});
	}
};

/**
 * Attempts the notification for a just-submitted message. A claim conflict is
 * not an error: another worker already owns the retry and the idempotency key
 * protects against duplicate email delivery.
 */
export const processContactNotification = async (
	messageId: string,
	config: ContactEmailConfig
): Promise<'sent' | 'failed' | 'not_claimed'> => {
	const [entry] = await claimContactNotifications(1, messageId);
	if (!entry) return 'not_claimed';
	return deliverClaimedNotification(config, entry);
};

/**
 * Claims and processes a bounded batch for the retry endpoint. Claiming is
 * atomic in PostgreSQL, so concurrent invocations never process the same row
 * while its lease is held.
 */
export const retryContactNotifications = async (
	limit = 10,
	messageId: string | null = null
): Promise<ContactNotificationRetryResult> => {
	const config = getContactNotificationConfig();
	if (!config) {
		return { configured: false, claimed: 0, sent: 0, failed: 0, errors: 0 };
	}

	const entries = await claimContactNotifications(limit, messageId);
	const outcomes = await Promise.all(
		entries.map(async (entry) => {
			try {
				return await deliverClaimedNotification(config, entry);
			} catch (error) {
				console.error('Contact notification retry failed unexpectedly.', {
					messageId: entry.id,
					errorName: error instanceof Error ? error.name : 'unknown'
				});
				return 'error' as const;
			}
		})
	);

	return {
		configured: true,
		claimed: entries.length,
		sent: outcomes.filter((outcome) => outcome === 'sent').length,
		failed: outcomes.filter((outcome) => outcome === 'failed').length,
		errors: outcomes.filter((outcome) => outcome === 'error').length
	};
};
