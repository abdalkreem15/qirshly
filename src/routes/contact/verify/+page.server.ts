import { fail, redirect, type Actions, type ServerLoad } from '@sveltejs/kit';
import {
	setContactProofCookie,
	verifyContactEmailToken
} from '#lib/server/contact-email-verification.js';
import { isValidContactVerificationSecret } from '#lib/server/contact-verification.js';
import { readFormData } from '#lib/server/input-validation.js';
import { isSameOriginRequest } from '#lib/server/request-origin.js';

const VERIFY_REQUEST_MAX_BYTES = 4096;

export const load: ServerLoad = ({ url, setHeaders }) => {
	setHeaders({
		'Cache-Control': 'no-store',
		'Referrer-Policy': 'no-referrer'
	});

	const token = url.searchParams.get('token') ?? '';
	const tokenValid = isValidContactVerificationSecret(token);
	return {
		token: tokenValid ? token : '',
		tokenValid
	};
};

export const actions: Actions = {
	default: async ({ request, cookies, url }) => {
		if (!isSameOriginRequest(request, url.origin)) {
			return fail(403, {
				verificationError: 'contact.errors.invalidOrigin' as const
			});
		}

		let data: FormData | null;
		try {
			data = await readFormData(request, VERIFY_REQUEST_MAX_BYTES);
		} catch (caught) {
			console.error('Contact verification form body could not be read.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			return fail(400, {
				verificationError: 'contact.errors.verificationInvalid' as const
			});
		}

		if (!data) {
			return fail(413, {
				verificationError: 'contact.errors.verificationInvalid' as const
			});
		}

		const token = data.get('token');
		if (typeof token !== 'string' || !isValidContactVerificationSecret(token)) {
			return fail(400, {
				verificationError: 'contact.errors.verificationInvalid' as const
			});
		}

		let result;
		try {
			result = await verifyContactEmailToken(token);
		} catch (caught) {
			console.error('Contact verification token could not be processed.', {
				errorName: caught instanceof Error ? caught.name : 'unknown'
			});
			return fail(503, {
				verificationError: 'contact.errors.verificationUnexpected' as const
			});
		}

		if (result.outcome !== 'verified') {
			return fail(400, {
				verificationError: 'contact.errors.verificationInvalid' as const
			});
		}

		setContactProofCookie(cookies, result.proofToken);
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/contact');
	}
};
