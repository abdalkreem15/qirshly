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

const ALLOWED_FIELDS = new Set<string>(CONTACT_FIELD_NAMES);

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
			};
	  };

const emptyValues = (): ContactFormValues => ({ category: '', message: '', replyEmail: '' });

const normalizeLineEndings = (value: string): string => value.replace(/\r\n?/g, '\n');

/**
 * Reads a form body whose shape has already been checked. Every field must be
 * present at most once and must be a string; files are never valid contact
 * input.
 */
const readCheckedFields = (
	data: FormData
): { ok: true; fields: Map<string, string> } | { ok: false } => {
	const fields = new Map<string, string>();

	for (const key of data.keys()) {
		if (!ALLOWED_FIELDS.has(key)) return { ok: false };
	}

	for (const key of ALLOWED_FIELDS) {
		const entries = data.getAll(key);
		if (entries.length > 1) return { ok: false };
		if (entries.length === 1) {
			const [entry] = entries;
			if (typeof entry !== 'string') return { ok: false };
			fields.set(key, entry);
		}
	}

	return { ok: true, fields };
};

export type ContactReplyEmailResult = { ok: true; email: string | null } | { ok: false };

export const parseContactReplyEmail = (rawValue: string): ContactReplyEmailResult => {
	const raw = rawValue.trim();
	if (!raw) return { ok: true, email: null };

	const email = normalizeEmail(raw);
	if (
		email.length > Math.min(MAX_EMAIL_LENGTH, CONTACT_REPLY_EMAIL_MAX_LENGTH) ||
		hasControlCharacters(raw) ||
		!isValidEmail(email)
	) {
		return { ok: false };
	}

	return { ok: true, email };
};

export const validateContactForm = (data: FormData): ContactFormValidation => {
	const checked = readCheckedFields(data);
	if (!checked.ok) {
		return {
			kind: 'invalid',
			formError: 'contact.errors.invalidRequest',
			fieldErrors: {},
			values: emptyValues()
		};
	}

	// The honeypot is an ordinary, enabled text input so bots submit it like
	// any other field. Its value is deliberately ignored for real users.
	if ((checked.fields.get(CONTACT_HONEYPOT_FIELD) ?? '').trim() !== '') {
		return { kind: 'spam' };
	}

	const rawCategory = (checked.fields.get('category') ?? '').trim();
	const rawMessage = normalizeLineEndings(checked.fields.get('message') ?? '').trim();
	const rawReplyEmail = (checked.fields.get('replyEmail') ?? '').trim();

	const category: ContactCategory | '' = isContactCategory(rawCategory) ? rawCategory : '';
	const replyEmailResult = parseContactReplyEmail(rawReplyEmail);
	const replyEmail = rawReplyEmail ? normalizeEmail(rawReplyEmail) : '';

	const values: ContactFormValues = { category, message: rawMessage, replyEmail };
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

	if (rawReplyEmail && !replyEmailResult.ok) {
		fieldErrors.replyEmail = 'contact.errors.email';
	}

	if (Object.keys(fieldErrors).length > 0) {
		return { kind: 'invalid', fieldErrors, values };
	}

	return {
		kind: 'valid',
		value: {
			category: category as ContactCategory,
			message: rawMessage,
			replyEmail: replyEmail || null,
			values
		}
	};
};
