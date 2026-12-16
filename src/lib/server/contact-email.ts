import {
	CONTACT_CATEGORY_EMAIL_LABELS,
	CONTACT_REPLY_EMAIL_MAX_LENGTH,
	isContactCategory,
	type ContactCategory
} from '#lib/contact.js';
import { MAX_EMAIL_LENGTH, isValidEmail } from '#lib/server/input-validation.js';

export const RESEND_EMAIL_ENDPOINT = 'https://api.resend.com/emails';
export const CONTACT_EMAIL_TIMEOUT_MS = 8000;

const hasControlCharacters = (value: string): boolean => {
	for (const character of value) {
		const code = character.codePointAt(0) ?? 0;
		if (code < 32 || code === 127) return true;
	}
	return false;
};

export interface ContactEmailSenderConfig {
	apiKey: string;
	from: string;
	endpoint: string;
}

export interface ContactEmailConfig extends ContactEmailSenderConfig {
	to: string[];
}

export type ContactEmailSenderConfigResult =
	| { status: 'disabled' }
	| { status: 'invalid'; message: string }
	| { status: 'configured'; config: ContactEmailSenderConfig };

export type ContactEmailConfigResult =
	| { status: 'disabled' }
	| { status: 'invalid'; message: string }
	| { status: 'configured'; config: ContactEmailConfig };

export interface ContactEmailMessage {
	id: string;
	category: ContactCategory;
	message: string;
	replyEmail: string | null;
	replyEmailVerified: boolean;
	userId: string | null;
}

export interface ContactVerificationEmailMessage {
	to: string;
	verifyUrl: string;
	expiresMinutes: number;
}

export type ContactEmailSendResult =
	{ ok: true } | { ok: false; errorCode: 'timeout' | 'network_error' | `http_${number}` };

const isValidFromAddress = (value: string): boolean => {
	if (!value || value.length > 320 || hasControlCharacters(value)) return false;
	if (isValidEmail(value)) return true;

	const match = /^[^<>]+<([^<>]+)>$/.exec(value);
	return Boolean(match && isValidEmail(match[1].trim()));
};

export const parseContactEmailSenderConfig = (input: {
	apiKey?: string;
	from?: string;
}): ContactEmailSenderConfigResult => {
	const apiKey = (input.apiKey ?? '').trim();
	const from = (input.from ?? '').trim();

	if (!apiKey && !from) return { status: 'disabled' };

	if (!apiKey || !from) {
		return {
			status: 'invalid',
			message: 'Set RESEND_API_KEY and CONTACT_EMAIL_FROM together, or leave both empty.'
		};
	}

	if (/\s/.test(apiKey) || hasControlCharacters(apiKey)) {
		return { status: 'invalid', message: 'RESEND_API_KEY contains invalid characters.' };
	}
	if (!isValidFromAddress(from)) {
		return { status: 'invalid', message: 'CONTACT_EMAIL_FROM is not a valid sender address.' };
	}

	return {
		status: 'configured',
		config: { apiKey, from, endpoint: RESEND_EMAIL_ENDPOINT }
	};
};

export const parseContactEmailConfig = (input: {
	apiKey?: string;
	from?: string;
	to?: string;
}): ContactEmailConfigResult => {
	const apiKey = (input.apiKey ?? '').trim();
	const from = (input.from ?? '').trim();
	const rawTo = (input.to ?? '').trim();

	if (!apiKey && !from && !rawTo) return { status: 'disabled' };

	if (!apiKey || !from || !rawTo) {
		return {
			status: 'invalid',
			message:
				'Set RESEND_API_KEY, CONTACT_EMAIL_FROM, and CONTACT_EMAIL_TO together, or leave all three empty.'
		};
	}

	const sender = parseContactEmailSenderConfig({ apiKey, from });
	if (sender.status !== 'configured') return sender;

	const recipients = rawTo.split(',').map((recipient) => recipient.trim());
	if (
		recipients.length === 0 ||
		recipients.length > 10 ||
		recipients.some(
			(recipient) =>
				!recipient ||
				recipient.length > Math.min(MAX_EMAIL_LENGTH, CONTACT_REPLY_EMAIL_MAX_LENGTH) ||
				!isValidEmail(recipient)
		)
	) {
		return { status: 'invalid', message: 'CONTACT_EMAIL_TO contains an invalid recipient.' };
	}

	return {
		status: 'configured',
		config: { ...sender.config, to: recipients }
	};
};

export const buildContactEmailRequest = (
	config: ContactEmailConfig,
	entry: ContactEmailMessage
): { headers: Record<string, string>; body: Record<string, unknown> } => {
	if (!isContactCategory(entry.category)) {
		throw new Error('Cannot notify for an invalid contact category.');
	}

	const replyEmailDescription = entry.replyEmail
		? `${entry.replyEmail} (${entry.replyEmailVerified ? 'verified' : 'unverified, not used for replies'})`
		: 'Not provided';

	const text = [
		'New contact message from qirshly',
		'',
		`Subject: ${CONTACT_CATEGORY_EMAIL_LABELS[entry.category]}`,
		`Message ID: ${entry.id}`,
		`Reply email: ${replyEmailDescription}`,
		`Signed-in submission: ${entry.userId ? 'yes' : 'no'}`,
		'',
		'Message:',
		entry.message
	].join('\n');

	const body: Record<string, unknown> = {
		from: config.from,
		to: config.to,
		subject: `[qirshly] ${CONTACT_CATEGORY_EMAIL_LABELS[entry.category]}`,
		text
	};

	// Only a verified reply address may be presented as a reply-to target.
	if (entry.replyEmail && entry.replyEmailVerified) {
		body.reply_to = entry.replyEmail;
	}

	return {
		headers: {
			Authorization: `Bearer ${config.apiKey}`,
			'Content-Type': 'application/json',
			// Resend uses this key to suppress duplicates if a response is lost
			// and the same message is retried after its claim lease expires.
			'Idempotency-Key': `contact-${entry.id}`
		},
		body
	};
};

export const buildContactVerificationEmailRequest = (
	config: ContactEmailSenderConfig,
	entry: ContactVerificationEmailMessage
): { headers: Record<string, string>; body: Record<string, unknown> } => {
	const text = [
		'Someone requested to use this address for a reply to a message sent through qirshly.',
		'',
		'Open this link in the same browser where you are writing your message to verify your reply email:',
		entry.verifyUrl,
		'',
		`This link expires in ${entry.expiresMinutes} minutes and can only be used once.`,
		'Complete verification and send your message in the same browser.',
		'If you did not request this, you can safely ignore this email.'
	].join('\n');

	return {
		headers: {
			Authorization: `Bearer ${config.apiKey}`,
			'Content-Type': 'application/json'
		},
		body: {
			from: config.from,
			to: [entry.to],
			subject: 'Verify your reply email for qirshly',
			text
		}
	};
};

const sendEmailRequest = async (
	config: ContactEmailSenderConfig,
	request: { headers: Record<string, string>; body: Record<string, unknown> },
	fetchImpl: typeof fetch
): Promise<ContactEmailSendResult> => {
	let response: Response;
	try {
		response = await fetchImpl(config.endpoint, {
			method: 'POST',
			headers: request.headers,
			body: JSON.stringify(request.body),
			signal: AbortSignal.timeout(CONTACT_EMAIL_TIMEOUT_MS)
		});
	} catch (error) {
		if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
			return { ok: false, errorCode: 'timeout' };
		}
		return { ok: false, errorCode: 'network_error' };
	}

	if (!response.ok) {
		return { ok: false, errorCode: `http_${response.status}` };
	}

	return { ok: true };
};

export const sendContactEmail = async (
	config: ContactEmailConfig,
	entry: ContactEmailMessage,
	fetchImpl: typeof fetch = fetch
): Promise<ContactEmailSendResult> => {
	const request = buildContactEmailRequest(config, entry);
	return sendEmailRequest(config, request, fetchImpl);
};

export const sendContactVerificationEmail = async (
	config: ContactEmailSenderConfig,
	entry: ContactVerificationEmailMessage,
	fetchImpl: typeof fetch = fetch
): Promise<ContactEmailSendResult> => {
	const request = buildContactVerificationEmailRequest(config, entry);
	return sendEmailRequest(config, request, fetchImpl);
};
