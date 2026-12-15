import { isValidEmail, normalizeEmail } from '#lib/server/input-validation.js';

const parseEmailList = (value: string | undefined): string[] => {
	const emails = (value ?? '')
		.split(',')
		.map((email) => email.trim())
		.filter((email) => email.length > 0 && isValidEmail(email))
		.map(normalizeEmail);

	return [...new Set(emails)];
};

/**
 * Resolves which signed-in accounts may trigger manual notification retries
 * in the app. `CONTACT_ADMIN_EMAILS` is an explicit allowlist; when it is not
 * configured, the notification recipients in `CONTACT_EMAIL_TO` own the inbox
 * and are treated as operators. An explicitly configured allowlist never
 * falls back to recipients, even when every entry is invalid.
 */
export const parseContactAdminEmails = (
	adminEmails: string | undefined,
	fallbackRecipients: string | undefined
): string[] => {
	if ((adminEmails ?? '').trim()) {
		return parseEmailList(adminEmails);
	}

	return parseEmailList(fallbackRecipients);
};

export const isContactRetryAdmin = (
	userEmail: string | null | undefined,
	adminEmails: string | undefined,
	fallbackRecipients: string | undefined
): boolean => {
	if (!userEmail) return false;

	const normalized = normalizeEmail(userEmail);
	if (!isValidEmail(normalized)) return false;

	return parseContactAdminEmails(adminEmails, fallbackRecipients).includes(normalized);
};
