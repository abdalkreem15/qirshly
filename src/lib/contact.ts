export const CONTACT_CATEGORIES = ['bug_report', 'feature_request', 'general_inquiry'] as const;

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

export type ContactField = 'category' | 'message' | 'replyEmail';

export type ContactNotificationStatus = 'pending' | 'sent' | 'failed' | 'disabled';

export const CONTACT_FIELD_NAMES = ['category', 'message', 'replyEmail', 'website'] as const;

export const CONTACT_HONEYPOT_FIELD = 'website';

export const CONTACT_MESSAGE_MIN_LENGTH = 5;
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;
export const CONTACT_REPLY_EMAIL_MAX_LENGTH = 254;
export const CONTACT_REQUEST_MAX_BYTES = 16 * 1024;
export const CONTACT_EMAIL_VERIFICATION_TTL_SECONDS = 30 * 60;
export const CONTACT_EMAIL_PROOF_TTL_SECONDS = 30 * 60;

export const CONTACT_CATEGORY_LABEL_KEYS: Record<ContactCategory, string> = {
	bug_report: 'Bug Report',
	feature_request: 'Feature Request',
	general_inquiry: 'General Inquiry'
};

export const CONTACT_CATEGORY_EMAIL_LABELS: Record<ContactCategory, string> = {
	bug_report: 'Bug report',
	feature_request: 'Feature request',
	general_inquiry: 'General inquiry'
};

export const isContactCategory = (value: string): value is ContactCategory =>
	(CONTACT_CATEGORIES as readonly string[]).includes(value);

// PostgreSQL char_length counts Unicode code points. Counting code points here
// keeps the live counter, server validation, and database constraint aligned
// for messages containing emoji or other supplementary characters.
export const countContactCharacters = (value: string): number => Array.from(value).length;

export type ContactErrorCode =
	| 'contact.errors.category'
	| 'contact.errors.messageRequired'
	| 'contact.errors.messageTooShort'
	| 'contact.errors.messageTooLong'
	| 'contact.errors.messageInvalid'
	| 'contact.errors.email'
	| 'contact.errors.invalidRequest'
	| 'contact.errors.tooLarge'
	| 'contact.errors.rateLimited'
	| 'contact.errors.emailUnverified'
	| 'contact.errors.verificationUnavailable'
	| 'contact.errors.verificationRateLimited'
	| 'contact.errors.verificationEmailFailed'
	| 'contact.errors.verificationInvalid'
	| 'contact.errors.verificationNetwork'
	| 'contact.errors.verificationUnexpected'
	| 'contact.errors.invalidOrigin'
	| 'contact.errors.unavailable'
	| 'contact.errors.network'
	| 'contact.errors.unexpected'
	| 'contact.errors.authenticationRequired'
	| 'contact.errors.forbidden'
	| 'contact.errors.notificationsDisabled'
	| 'contact.errors.retryFailed';

export const CONTACT_ERROR_MESSAGES: Record<ContactErrorCode, string> = {
	'contact.errors.category': 'Choose a valid subject.',
	'contact.errors.messageRequired': 'Enter a message.',
	'contact.errors.messageTooShort': `Message must be at least ${CONTACT_MESSAGE_MIN_LENGTH} characters.`,
	'contact.errors.messageTooLong': `Message must be at most ${CONTACT_MESSAGE_MAX_LENGTH} characters.`,
	'contact.errors.messageInvalid': 'Message contains characters that are not allowed.',
	'contact.errors.email': 'Enter a valid email address or leave this field empty.',
	'contact.errors.invalidRequest': 'The form submission could not be read. Please try again.',
	'contact.errors.tooLarge':
		'Your message is too large to submit. Please shorten it and try again.',
	'contact.errors.rateLimited': 'You have reached the message limit. Please try again later.',
	'contact.errors.emailUnverified':
		'Verify this email address before sending, or leave the field empty to send without a reply address.',
	'contact.errors.verificationUnavailable':
		'Email verification is unavailable right now. Leave the reply email empty to send without a reply address.',
	'contact.errors.verificationRateLimited':
		'Too many verification emails were requested. Please try again later.',
	'contact.errors.verificationEmailFailed':
		'Could not send the verification email. Please try again later, or leave the email field empty.',
	'contact.errors.verificationInvalid':
		'This verification link is invalid or has expired. Request a new verification email from the contact page.',
	'contact.errors.verificationNetwork':
		'Could not verify your email. Check your connection and try again.',
	'contact.errors.verificationUnexpected':
		'Something went wrong and your email could not be verified. Please try again.',
	'contact.errors.invalidOrigin':
		'This request could not be verified. Refresh the page and try again.',
	'contact.errors.unavailable': 'Messages cannot be sent right now. Please try again later.',
	'contact.errors.network': 'Could not send your message. Check your connection and try again.',
	'contact.errors.unexpected':
		'Something went wrong and your message was not sent. Please try again.',
	'contact.errors.authenticationRequired': 'Sign in to retry notifications.',
	'contact.errors.forbidden': 'You do not have permission to retry notifications.',
	'contact.errors.notificationsDisabled': 'Email notifications are not configured.',
	'contact.errors.retryFailed': 'Could not retry notifications. Please try again later.'
};
