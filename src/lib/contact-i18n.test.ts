import { describe, expect, it } from 'vitest';
import {
	CONTACT_CATEGORIES,
	CONTACT_CATEGORY_LABEL_KEYS,
	CONTACT_ERROR_MESSAGES
} from './contact.js';
import { translate } from './i18n.js';

const contactPageStrings = [
	'Contact Developer',
	'Contact',
	'Get in touch',
	'We’d love to hear from you',
	'Found a bug, have an idea, or just want to say hi? Send a message and it will go straight to the developer.',
	'You can get in touch about:',
	'Bug reports',
	'Something is not working as expected.',
	'Feature requests and suggestions',
	'Ideas that would make qirshly more useful.',
	'General inquiries',
	'Questions about qirshly or how it works.',
	'Feedback about qirshly',
	'Tell me what you like or what could be better.',
	'Or just to say hi!',
	'A friendly hello is always welcome.',
	'Send a message',
	'Subject',
	'Choose a subject',
	'Message',
	'Tell me what happened, what you would like to see, or anything else on your mind…',
	'At least {{min}} characters.',
	'{{count}} / {{max}} characters',
	'Reply email',
	'We prefilled your account email. Replace it if you would rather get a reply somewhere else.',
	'Leave this field empty if you do not need a reply.',
	'Please do not include passwords or sensitive financial details.',
	'Send message',
	'Sending…',
	'Message received',
	'Thank you for getting in touch. Your message has been saved and the developer will see it.',
	'You can try again {{when}}.',
	'Optional',
	'Notification delivery',
	'Pending and failed contact email notifications are retried automatically. You can retry them now if you need an immediate attempt.',
	'Retrying…',
	'Retry notifications now',
	'No eligible pending or failed notifications were found to retry.',
	'Contact notifications: {{claimed}} claimed, {{sent}} sent, {{failed}} failed, {{errors}} errors.',
	'No reply email provided',
	'Not verified',
	'Verified',
	'Verify email',
	'Resend verification email',
	'Sending verification…',
	'Verification email sent',
	'Verification email sent to {{email}}.',
	'Check your inbox and open the verification link in the same browser where you are sending this message. The link and browser verification expire after 30 minutes and can only be used once.',
	'Verification must be completed and the message sent in the same browser.',
	'This address is verified for replies. Finish your message and send it in this browser.',
	'Your account email is not automatically verified for replies. Verify it to receive a response, or clear this field.',
	'Email verification is unavailable right now. Leave this field empty to send without a reply address.',
	'Verify reply email',
	'Confirm that this address belongs to you so the developer can reply to it.',
	'Complete verification in the same browser where you are writing your message. Return to the contact page after verifying.',
	'Verify email address',
	'Verifying…',
	'Back to Contact Developer'
];

describe('contact localization', () => {
	it('has Arabic translations for every contact page, category, and error string', () => {
		const keys = [
			...contactPageStrings,
			...CONTACT_CATEGORIES.map((category) => CONTACT_CATEGORY_LABEL_KEYS[category]),
			...Object.values(CONTACT_ERROR_MESSAGES)
		];

		for (const key of keys) {
			expect(translate('ar', key), key).not.toBe(key);
		}
	});

	it('keeps English strings unchanged and interpolates parameters', () => {
		expect(translate('en', 'At least {{min}} characters.', { min: '20' })).toBe(
			'At least 20 characters.'
		);
		expect(translate('ar', '{{count}} / {{max}} characters', { count: '١٢', max: '٢٠٠٠' })).toBe(
			'١٢ / ٢٠٠٠ حرفًا'
		);
	});
});
