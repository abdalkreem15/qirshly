import { dev } from '$app/env';
import { fail, redirect, type Actions, type ServerLoad } from '@sveltejs/kit';
import { CONTACT_REQUEST_MAX_BYTES } from '#lib/contact.js';
import {
	getContactNotificationConfig,
	isContactNotificationAdmin,
	processContactNotification,
	retryContactNotifications
} from '#lib/server/contact-notification.js';
import { submitContactMessage } from '#lib/server/contact-submissions.js';
import { deleteContactUploadByHash, loadContactUpload } from '#lib/server/contact-upload.js';
import { validateContactForm } from '#lib/server/contact-validation.js';
import { readFormData } from '#lib/server/input-validation.js';

const CONTACT_SENT_COOKIE = 'qirshly_contact_sent';

export const load: ServerLoad = ({ locals, cookies, setHeaders }) => {
	// Authenticated responses already get `private, no-store` from hooks.server.ts.
	// Anonymous contact responses need the same protection because the success
	// flash depends on a one-time cookie and shared caches must never replay it.
	if (!locals.user) {
		setHeaders({ 'Cache-Control': 'no-store' });
	}

	const sentCookie = cookies.get(CONTACT_SENT_COOKIE);
	const sentWithAttachment = sentCookie === 'image';
	const sent = sentCookie === '1' || sentWithAttachment;
	if (sent) {
		cookies.delete(CONTACT_SENT_COOKIE, { path: '/contact' });
	}

	return {
		accountEmail: locals.user?.email ?? '',
		isAuthenticated: Boolean(locals.user),
		canRetryNotifications: locals.user ? isContactNotificationAdmin(locals.user.email) : false,
		sent,
		sentWithAttachment
	};
};

export const actions: Actions = {
	submit: async ({ request, locals, cookies, getClientAddress, setHeaders }) => {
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

		const validation = await validateContactForm(data);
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
		let attachment = validation.value.attachment;
		let uploadTokenHash: string | null = null;

		if (validation.value.uploadToken) {
			let loaded;
			try {
				loaded = await loadContactUpload(validation.value.uploadToken);
			} catch (caught) {
				console.error('Contact image upload could not be read.', {
					errorName: caught instanceof Error ? caught.name : 'unknown'
				});
				return fail(500, {
					formError: 'contact.errors.unavailable' as const,
					values
				});
			}
			if (!loaded.ok) {
				return fail(400, {
					fieldErrors: { attachment: loaded.errorCode },
					values
				});
			}
			attachment = loaded.attachment;
			uploadTokenHash = loaded.tokenHash;
		}

		const notificationConfig = getContactNotificationConfig();
		const hasAttachment = attachment !== null;

		let submission;
		try {
			submission = await submitContactMessage({
				category: validation.value.category,
				message: validation.value.message,
				replyEmail: validation.value.replyEmail,
				userId: locals.user?.id ?? null,
				clientAddress: getClientAddress(),
				notificationPending: notificationConfig !== null,
				attachment,
				uploadTokenHash
			});
		} catch (caught) {
			console.error('Contact message could not be stored.', caught);
			return fail(500, {
				formError: 'contact.errors.unavailable' as const,
				values
			});
		}

		if (submission.outcome === 'upload_expired' || submission.outcome === 'upload_invalid') {
			if (uploadTokenHash) {
				try {
					await deleteContactUploadByHash(uploadTokenHash);
				} catch {
					// Expired uploads are also removed by normal cleanup.
				}
			}
			return fail(400, {
				fieldErrors: {
					attachment:
						submission.outcome === 'upload_expired'
							? ('contact.errors.attachmentExpired' as const)
							: ('contact.errors.attachmentUnsupported' as const)
				},
				values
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

		cookies.set(CONTACT_SENT_COOKIE, hasAttachment ? 'image' : '1', {
			path: '/contact',
			httpOnly: true,
			sameSite: 'lax',
			secure: !dev,
			maxAge: 60
		});

		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/contact');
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
