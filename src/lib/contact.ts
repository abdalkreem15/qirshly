import {
	CONTACT_ATTACHMENT_FIELD,
	CONTACT_UPLOAD_TOKEN_FIELD,
	MAX_CONTACT_ATTACHMENT_BYTES
} from './contact-attachment.js';

export const CONTACT_CATEGORIES = ['bug_report', 'feature_request', 'general_inquiry'] as const;

export type ContactCategory = (typeof CONTACT_CATEGORIES)[number];

export type ContactField =
	'category' | 'message' | 'replyEmail' | 'replyEmailConfirmed' | 'attachment';

export type ContactNotificationStatus = 'pending' | 'sent' | 'failed' | 'disabled';

export const CONTACT_FIELD_NAMES = [
	'category',
	'message',
	'replyEmail',
	'replyEmailConfirmed',
	CONTACT_ATTACHMENT_FIELD,
	CONTACT_UPLOAD_TOKEN_FIELD,
	'website'
] as const;

export const CONTACT_HONEYPOT_FIELD = 'website';

export const CONTACT_MESSAGE_MIN_LENGTH = 5;
export const CONTACT_MESSAGE_MAX_LENGTH = 2000;
export const CONTACT_REPLY_EMAIL_MAX_LENGTH = 254;
export const CONTACT_FIELDS_REQUEST_MAX_BYTES = 16 * 1024;
// Leave bounded room for multipart boundaries and part headers so an
// oversized image reaches validation and gets an image-specific error.
export const CONTACT_REQUEST_MAX_BYTES =
	CONTACT_FIELDS_REQUEST_MAX_BYTES + MAX_CONTACT_ATTACHMENT_BYTES + 64 * 1024;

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
	| 'contact.errors.emailConfirmRequired'
	| 'contact.errors.attachmentUnsupported'
	| 'contact.errors.attachmentTooLarge'
	| 'contact.errors.attachmentEmpty'
	| 'contact.errors.attachmentMultiple'
	| 'contact.errors.attachmentExpired'
	| 'contact.errors.attachmentUpload'
	| 'contact.errors.invalidRequest'
	| 'contact.errors.tooLarge'
	| 'contact.errors.rateLimited'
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
	'contact.errors.emailConfirmRequired':
		'Confirm that this is your email address, or leave the field empty.',
	'contact.errors.attachmentUnsupported': 'Choose a JPEG, PNG, WebP, or GIF image.',
	'contact.errors.attachmentTooLarge':
		'The image is too large. Choose an image of 5 MB or smaller.',
	'contact.errors.attachmentEmpty': 'The image file is empty. Choose another image.',
	'contact.errors.attachmentMultiple': 'Attach only one image.',
	'contact.errors.attachmentExpired': 'The image upload expired. Choose the image again.',
	'contact.errors.attachmentUpload':
		'Could not upload the image. Check your connection and try again.',
	'contact.errors.invalidRequest': 'The form submission could not be read. Please try again.',
	'contact.errors.tooLarge':
		'Your message or image is too large to submit. Choose a smaller image and try again.',
	'contact.errors.rateLimited': 'You have reached the message limit. Please try again later.',
	'contact.errors.unavailable': 'Messages cannot be sent right now. Please try again later.',
	'contact.errors.network': 'Could not send your message. Check your connection and try again.',
	'contact.errors.unexpected':
		'Something went wrong and your message was not sent. Please try again.',
	'contact.errors.authenticationRequired': 'Sign in to retry notifications.',
	'contact.errors.forbidden': 'You do not have permission to retry notifications.',
	'contact.errors.notificationsDisabled': 'Email notifications are not configured.',
	'contact.errors.retryFailed': 'Could not retry notifications. Please try again later.'
};
