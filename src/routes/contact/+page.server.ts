import { dev } from '$app/env';
import { APP_URL } from '$app/env/private';
import { fail, redirect, type Actions, type ServerLoad } from '@sveltejs/kit';
import { CONTACT_EMAIL_VERIFICATION_TTL_SECONDS, CONTACT_REQUEST_MAX_BYTES } from '#lib/contact.js';
import { sendContactVerificationEmail } from '#lib/server/contact-email.js';
import {
	clearContactProofCookie,
	deleteContactEmailProof,
	getVerifiedContactEmail,
	issueContactEmailVerification,
	readContactProofCookie,
	revokeContactEmailVerificationToken
} from '#lib/server/contact-email-verification.js';
import {
	getContactNotificationConfig,
	getContactVerificationEmailConfig,
	isContactNotificationAdmin,
	processContactNotification,
	retryContactNotifications
} from '#lib/server/contact-notification.js';
import {
	hashContactVerificationSecret,
	isValidContactVerificationSecret
} from '#lib/server/contact-verification.js';
import { submitContactMessage } from '#lib/server/contact-submissions.js';
import { parseContactReplyEmail, validateContactForm } from '#lib/server/contact-validation.js';
import { readFormData } from '#lib/server/input-validation.js';
import { isSameOriginRequest, resolvePublicOrigin } from '#lib/server/request-origin.js';

const CONTACT_SENT_COOKIE = 'qirshly_contact_sent';

export const load: ServerLoad = async ({ locals, cookies, setHeaders }) => {
	// Authenticated responses already get `private, no-store` from hooks.server.ts.
	// Anonymous contact responses need the same protection because the success
	// flash depends on a one-time cookie and shared caches must never replay it.
	if (!locals.user) {
		setHeaders({ 'Cache-Control': 'no-store' });
	}

	const sent = cookies.get(CONTACT_SENT_COOKIE) === '1';
	if (sent) {
		cookies.delete(CONTACT_SENT_COOKIE, { path: '/contact' });
	}

	let verifiedReplyEmail: string | null = null;
	const proofToken = readContactProofCookie(cookies);
	if (proofToken) {
		if (!isValidContactVerificationSecret(proofToken)) {
			clearContactProofCookie(cookies);
		} else {
			try {
				verifiedReplyEmail = await getVerifiedContactEmail(proofToken);
				if (!verifiedReplyEmail) clearContactProofCookie(cookies);
			} catch (caught) {
				console.error('Contact reply-email proof lookup failed.', {
					errorName: caught instanceof Error ? caught.name : 'unknown'
				});
			}
		}
	}

	return {
		accountEmail: locals.user?.email ?? '',
		isAuthenticated: Boolean(locals.user),
		canRetryNotifications: locals.user ? isContactNotificationAdmin(locals.user.email) : false,
		sent,
		verifiedReplyEmail,
		emailVerificationAvailable: Boolean(getContactVerificationEmailConfig())
	};
};

export const actions: Actions = {
	submit: async ({ request, locals, cookies, getClientAddress, setHeaders, url }) => {
		if (!isSameOriginRequest(request, url.origin)) {
			return fail(403, { formError: 'contact.errors.invalidOrigin' as const });
		}

		let data: FormData | null;
		try {
			data = await readFormData(request, CONTACT_REQUEST_MAX_BYTES);
		} catch (caught) {
			console.error('Contact form body could not be read.', caught);
			return fail(400, { formError: 'contact.errors.invalidRequest' as const });
		}

		if (!data) {
			return fail(413, { formError: 'contact.errors.tooLarge' as const });
		}

		const validation = validateContactForm(data);
		if (validation.kind === 'invalid') {
			return fail(400, {
				formError: validation.formError,
				fieldErrors: validation.fieldErrors,
				values: validation.values
			});
		}

		if (validation.kind === 'spam') {
			// Give bots no signal that the honeypot worked. Nothing is stored or
			// queued, and this branch consumes no rate-limit allowance.
			cookies.set(CONTACT_SENT_COOKIE, '1', {
				path: '/contact',
				httpOnly: true,
				sameSite: 'lax',
				secure: !dev,
				maxAge: 60
			});
			// eslint-disable-next-line @typescript-eslint/only-throw-error
			throw redirect(303, '/contact');
		}

		const values = validation.value.values;
		const replyEmail = validation.value.replyEmail;
		const proofToken = readContactProofCookie(cookies);
		let replyEmailProofHash: string | null = null;

		if (replyEmail) {
			if (!isValidContactVerificationSecret(proofToken)) {
				if (proofToken) clearContactProofCookie(cookies);
				return fail(400, {
					fieldErrors: { replyEmail: 'contact.errors.emailUnverified' as const },
					values,
					proofRejected: true
				});
			}

			let verifiedEmail: string | null;
			try {
				verifiedEmail = await getVerifiedContactEmail(proofToken as string);
			} catch (caught) {
				console.error('Contact reply-email proof could not be checked.', {
					errorName: caught instanceof Error ? caught.name : 'unknown'
				});
				return fail(503, {
					formError: 'contact.errors.unavailable' as const,
					values
				});
			}

			if (!verifiedEmail) {
				clearContactProofCookie(cookies);
				return fail(400, {
					fieldErrors: { replyEmail: 'contact.errors.emailUnverified' as const },
					values,
					proofRejected: true
				});
			}

			if (verifiedEmail !== replyEmail) {
				return fail(400, {
					fieldErrors: { replyEmail: 'contact.errors.emailUnverified' as const },
					values
				});
			}

			replyEmailProofHash = hashContactVerificationSecret(proofToken as string);
		}

		const notificationConfig = getContactNotificationConfig();

		let submission;
		try {
			submission = await submitContactMessage({
				category: validation.value.category,
				message: validation.value.message,
				replyEmail,
				replyEmailProofHash,
				userId: locals.user?.id ?? null,
				clientAddress: getClientAddress(),
				notificationPending: notificationConfig !== null
			});
		} catch (caught) {
			console.error('Contact message could not be stored.', caught);
			return fail(500, {
				formError: 'contact.errors.unavailable' as const,
				values
			});
		}

		if (submission.outcome === 'email_unverified') {
			clearContactProofCookie(cookies);
			return fail(400, {
				fieldErrors: { replyEmail: 'contact.errors.emailUnverified' as const },
				values,
				proofRejected: true
			});
		}

		if (submission.outcome === 'rate_limited') {
			setHeaders({ 'Retry-After': String(submission.retryAfterSeconds) });
			return fail(429, {
				formError: 'contact.errors.rateLimited' as const,
				retryAfterSeconds: submission.retryAfterSeconds,
				values
			});
		}

		if (replyEmail) {
			// The proof was consumed by the database submission function.
			clearContactProofCookie(cookies);
		} else if (proofToken) {
			// A no-email submission does not need a stored verified address.
			clearContactProofCookie(cookies);
			try {
				await deleteContactEmailProof(proofToken);
			} catch (caught) {
				console.error('Unused contact reply-email proof could not be removed.', {
					errorName: caught instanceof Error ? caught.name : 'unknown'
				});
			}
		}

		if (notificationConfig) {
			try {
				await processContactNotification(submission.messageId, notificationConfig);
			} catch (caught) {
				// The message row is already committed and is the authoritative
				// inbox. A notification problem must never turn this into a failed
				// submission or alter the success response.
				console.error('Contact notification attempt failed after storage.', {
					messageId: submission.messageId,
					errorName: caught instanceof Error ? caught.name : 'unknown'
				});
			}
		}

		cookies.set(CONTACT_SENT_COOKIE, '1', {
			path: '/contact',
			httpOnly: true,
			sameSite: 'lax',
			secure: !dev,
			maxAge: 60
		});

		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/contact');
	},

	requestVerification: async ({ request, getClientAddress, setHeaders, url }) => {
		if (!isSameOriginRequest(request, url.origin)) {
			return fail(403, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.invalidOrigin' as const
			});
		}

		let data: FormData | null;
		try {
			data = await readFormData(request, CONTACT_REQUEST_MAX_BYTES);
		} catch (caught) {
			console.error('Contact verification request body could not be read.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			return fail(400, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.invalidRequest' as const
			});
		}

		if (!data) {
			return fail(413, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.tooLarge' as const
			});
		}

		const rawEmail = data.get('replyEmail');
		if (typeof rawEmail !== 'string') {
			return fail(400, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.email' as const
			});
		}

		const parsedEmail = parseContactReplyEmail(rawEmail);
		if (!parsedEmail.ok || !parsedEmail.email) {
			return fail(400, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.email' as const,
				values: { replyEmail: rawEmail.trim() }
			});
		}

		const email = parsedEmail.email;
		const emailConfig = getContactVerificationEmailConfig();
		if (!emailConfig) {
			return fail(503, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.verificationUnavailable' as const,
				values: { replyEmail: email }
			});
		}

		let issued;
		try {
			issued = await issueContactEmailVerification({
				email,
				clientAddress: getClientAddress()
			});
		} catch (caught) {
			console.error('Contact verification email could not be issued.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			return fail(500, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.verificationUnexpected' as const,
				values: { replyEmail: email }
			});
		}

		if (issued.outcome === 'rate_limited') {
			setHeaders({ 'Retry-After': String(issued.retryAfterSeconds) });
			return fail(429, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.verificationRateLimited' as const,
				retryAfterSeconds: issued.retryAfterSeconds,
				values: { replyEmail: email }
			});
		}

		const origin = resolvePublicOrigin(APP_URL, url.origin);
		const verifyUrl = `${origin}/contact/verify?token=${encodeURIComponent(issued.token)}`;
		let sent: Awaited<ReturnType<typeof sendContactVerificationEmail>>;
		try {
			sent = await sendContactVerificationEmail(emailConfig, {
				to: email,
				verifyUrl,
				expiresMinutes: Math.ceil(CONTACT_EMAIL_VERIFICATION_TTL_SECONDS / 60)
			});
		} catch (caught) {
			console.error('Contact verification email could not be sent.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			sent = { ok: false, errorCode: 'network_error' };
		}

		if (!sent.ok) {
			try {
				await revokeContactEmailVerificationToken(issued.tokenHash);
			} catch (caught) {
				console.error('Unsent contact verification token could not be removed.', {
					errorName: caught instanceof Error ? caught.name : 'unknown'
				});
			}
			console.error('Contact verification email delivery failed.', {
				errorCode: sent.errorCode
			});
			return fail(503, {
				scope: 'verification' as const,
				verificationError: 'contact.errors.verificationEmailFailed' as const,
				values: { replyEmail: email }
			});
		}

		// The raw verification token only exists in the email link and briefly
		// in memory here; it is never logged, stored, or returned to the browser.
		return {
			scope: 'verification' as const,
			verificationSent: true,
			values: { replyEmail: email }
		};
	},

	retryNotifications: async ({ locals }) => {
		if (!locals.user) {
			return fail(401, {
				scope: 'retryNotifications' as const,
				retryError: 'contact.errors.authenticationRequired' as const
			});
		}

		if (!isContactNotificationAdmin(locals.user.email)) {
			return fail(403, {
				scope: 'retryNotifications' as const,
				retryError: 'contact.errors.forbidden' as const
			});
		}

		try {
			const result = await retryContactNotifications(10);
			if (!result.configured) {
				return fail(503, {
					scope: 'retryNotifications' as const,
					retryError: 'contact.errors.notificationsDisabled' as const
				});
			}

			return {
				scope: 'retryNotifications' as const,
				retryResult: result
			};
		} catch (caught) {
			console.error('Manual contact notification retry failed.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			return fail(500, {
				scope: 'retryNotifications' as const,
				retryError: 'contact.errors.retryFailed' as const
			});
		}
	}
};
