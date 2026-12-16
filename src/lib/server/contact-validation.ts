import {
	CONTACT_ATTACHMENT_FIELD,
	CONTACT_UPLOAD_TOKEN_FIELD,
	CONTACT_UPLOAD_TOKEN_PATTERN
} from '#lib/contact-attachment.js';
import {
	CONTACT_FIELD_NAMES,
	CONTACT_HONEYPOT_FIELD,
	CONTACT_MESSAGE_MAX_LENGTH,
	CONTACT_MESSAGE_MIN_LENGTH,
	CONTACT_REPLY_EMAIL_MAX_LENGTH,
	countContactCharacters,
	isContactCategory,
	type ContactCategory,
	type ContactErrorCode,
	type ContactField
} from '#lib/contact.js';
import { MAX_EMAIL_LENGTH, isValidEmail, normalizeEmail } from '#lib/server/input-validation.js';
import {
	validateContactAttachmentFile,
	type ValidatedContactAttachment
} from '#lib/server/contact-attachment.js';

const ALLOWED_FIELDS = new Set<string>(CONTACT_FIELD_NAMES);
const TEXT_FIELDS = [
	'category',
	'message',
	'replyEmail',
	'replyEmailConfirmed',
	CONTACT_UPLOAD_TOKEN_FIELD,
	CONTACT_HONEYPOT_FIELD
] as const;

const hasDisallowedMessageControls = (value: string): boolean => {
	for (const character of value) {
		const code = character.codePointAt(0) ?? 0;
		if ((code < 32 && code !== 9 && code !== 10) || code === 127) return true;
	}
	return false;
};

const hasControlCharacters = (value: string): boolean => {
	for (const character of value) {
		const code = character.codePointAt(0) ?? 0;
		if (code < 32 || code === 127) return true;
	}
	return false;
};

export interface ContactFormValues {
	category: ContactCategory | '';
	message: string;
	replyEmail: string;
	replyEmailConfirmed: boolean;
}

export type ContactFieldErrors = Partial<Record<ContactField, ContactErrorCode>>;

export type ContactFormValidation =
	| { kind: 'spam' }
	| {
			kind: 'invalid';
			formError?: ContactErrorCode;
			fieldErrors: ContactFieldErrors;
			values: ContactFormValues;
	  }
	| {
			kind: 'valid';
			value: {
				category: ContactCategory;
				message: string;
				replyEmail: string | null;
				values: ContactFormValues;
				attachment: ValidatedContactAttachment | null;
				uploadToken: string | null;
			};
	  };

const emptyValues = (): ContactFormValues => ({
	category: '',
	message: '',
	replyEmail: '',
	replyEmailConfirmed: false
});

const normalizeLineEndings = (value: string): string => value.replace(/\r\n?/g, '\n');

interface CheckedContactForm {
	fields: Map<string, string>;
	attachment: File | null;
	uploadToken: string | null;
}

type CheckedFieldsResult =
	| { ok: true; checked: CheckedContactForm }
	| { ok: false; formError?: ContactErrorCode; fieldErrors?: ContactFieldErrors };

/**
 * Reads the multipart form shape without trusting any field type. Every field
 * may appear at most once, files are accepted only under the attachment field,
 * and at most one upload source (direct file or staged upload token) is valid.
 */
const readCheckedFields = (data: FormData): CheckedFieldsResult => {
	const keys = new Set<string>();
	const counts = new Map<string, number>();

	for (const key of data.keys()) {
		if (!ALLOWED_FIELDS.has(key)) {
			return { ok: false, formError: 'contact.errors.invalidRequest' };
		}
		keys.add(key);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}

	if ((counts.get(CONTACT_ATTACHMENT_FIELD) ?? 0) > 1) {
		return {
			ok: false,
			fieldErrors: { attachment: 'contact.errors.attachmentMultiple' }
		};
	}
	for (const [key, count] of counts) {
		if (key !== CONTACT_ATTACHMENT_FIELD && count > 1) {
			return { ok: false, formError: 'contact.errors.invalidRequest' };
		}
	}

	const fields = new Map<string, string>();
	for (const key of TEXT_FIELDS) {
		const entries = data.getAll(key);
		if (entries.length === 0) continue;
		const [entry] = entries;
		if (typeof entry !== 'string') {
			return { ok: false, formError: 'contact.errors.invalidRequest' };
		}
		fields.set(key, entry);
	}

	let attachment: File | null = null;
	if (keys.has(CONTACT_ATTACHMENT_FIELD)) {
		const entry = data.get(CONTACT_ATTACHMENT_FIELD);
		if (!(entry instanceof File)) {
			return { ok: false, formError: 'contact.errors.invalidRequest' };
		}
		// Browsers submit an empty placeholder when no file is selected.
		if (!(entry.size === 0 && entry.name === '')) {
			attachment = entry;
		}
	}

	const rawUploadToken = (fields.get(CONTACT_UPLOAD_TOKEN_FIELD) ?? '').trim();
	const uploadToken = rawUploadToken || null;
	if (uploadToken && (attachment || !CONTACT_UPLOAD_TOKEN_PATTERN.test(uploadToken))) {
		return { ok: false, formError: 'contact.errors.invalidRequest' };
	}

	return { ok: true, checked: { fields, attachment, uploadToken } };
};

export const validateContactForm = async (data: FormData): Promise<ContactFormValidation> => {
	const checked = readCheckedFields(data);
	if (!checked.ok) {
		return {
			kind: 'invalid',
			formError: checked.formError,
			fieldErrors: checked.fieldErrors ?? {},
			values: emptyValues()
		};
	}

	const { fields, attachment, uploadToken } = checked.checked;

	// The honeypot is an ordinary, enabled text input so bots submit it like
	// any other field. Its value is deliberately ignored for real users.
	if ((fields.get(CONTACT_HONEYPOT_FIELD) ?? '').trim() !== '') {
		return { kind: 'spam' };
	}

	const rawCategory = (fields.get('category') ?? '').trim();
	const rawMessage = normalizeLineEndings(fields.get('message') ?? '').trim();
	const rawReplyEmail = (fields.get('replyEmail') ?? '').trim();
	const rawReplyEmailConfirmed = fields.get('replyEmailConfirmed') ?? '';

	const category: ContactCategory | '' = isContactCategory(rawCategory) ? rawCategory : '';
	const replyEmail = rawReplyEmail ? normalizeEmail(rawReplyEmail) : '';
	const replyEmailConfirmed = rawReplyEmailConfirmed === '1';

	const values: ContactFormValues = {
		category,
		message: rawMessage,
		replyEmail,
		replyEmailConfirmed
	};
	const fieldErrors: ContactFieldErrors = {};

	if (!isContactCategory(rawCategory)) {
		fieldErrors.category = 'contact.errors.category';
	}

	const messageLength = countContactCharacters(rawMessage);
	if (messageLength === 0) {
		fieldErrors.message = 'contact.errors.messageRequired';
	} else if (hasDisallowedMessageControls(rawMessage)) {
		fieldErrors.message = 'contact.errors.messageInvalid';
	} else if (messageLength < CONTACT_MESSAGE_MIN_LENGTH) {
		fieldErrors.message = 'contact.errors.messageTooShort';
	} else if (messageLength > CONTACT_MESSAGE_MAX_LENGTH) {
		fieldErrors.message = 'contact.errors.messageTooLong';
	}

	if (rawReplyEmail) {
		if (
			replyEmail.length > Math.min(MAX_EMAIL_LENGTH, CONTACT_REPLY_EMAIL_MAX_LENGTH) ||
			hasControlCharacters(rawReplyEmail) ||
			!isValidEmail(replyEmail)
		) {
			fieldErrors.replyEmail = 'contact.errors.email';
		}

		if (!replyEmailConfirmed) {
			fieldErrors.replyEmailConfirmed = 'contact.errors.emailConfirmRequired';
		}
	}

	if (Object.keys(fieldErrors).length > 0) {
		return { kind: 'invalid', fieldErrors, values };
	}

	let validatedAttachment: ValidatedContactAttachment | null = null;
	if (attachment) {
		const attachmentResult = await validateContactAttachmentFile(attachment);
		if (!attachmentResult.ok) {
			return {
				kind: 'invalid',
				fieldErrors: { attachment: attachmentResult.errorCode },
				values
			};
		}
		validatedAttachment = attachmentResult.attachment;
	}

	return {
		kind: 'valid',
		value: {
			category: category as ContactCategory,
			message: rawMessage,
			replyEmail: replyEmail || null,
			values,
			attachment: validatedAttachment,
			uploadToken
		}
	};
};
