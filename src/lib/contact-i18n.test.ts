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
	'Message and image received',
	'Thank you for getting in touch. Your message has been saved and the developer will see it.',
	'Thank you for getting in touch. Your message and image were saved and the developer will see them.',
	'You can try again {{when}}.',
	'Optional',
	'Attach a screenshot of the problem (optional)',
	'Attach an example or reference image (optional)',
	'Attach an image (optional)',
	'Accepted formats: JPEG, PNG, WebP, or GIF. Maximum size: 5 MB.',
	'Replace image',
	'Remove image',
	'Selected image',
	'Selected image preview',
	'Uploading image… {{current}} of {{total}}',
	'Image ready to attach.',
	'Try uploading again',
	'{{size}} B',
	'{{size}} KB',
	'{{size}} MB',
	'Notification delivery',
	'Pending and failed contact email notifications are retried automatically. You can retry them now if you need an immediate attempt.',
	'Retrying…',
	'Retry notifications now',
	'No eligible pending or failed notifications were found to retry.',
	'Contact notifications: {{claimed}} claimed, {{sent}} accepted by email provider, {{failed}} failed, {{errors}} errors.',
	'This is my email address'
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
		expect(
			translate('ar', 'Uploading image… {{current}} of {{total}}', {
				current: '٢',
				total: '٧'
			})
		).toBe('جارٍ رفع الصورة… ٢ من ٧');
	});
});
