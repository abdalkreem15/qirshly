import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'The database connection string.' },
	AUTH_SECRET: { description: 'Secret for signing session cookies.' },
	CRON_SECRET: {
		description:
			'Bearer token that protects the scheduled base-income and contact notification endpoints.',
		// Optional: when unset, the endpoints are only reachable in development.
		schema: (value) => value ?? ''
	},
	// Optional: when all three are set, contact messages also send an email
	// notification through Resend. The database row remains the authoritative
	// inbox and submission succeeds even when notification delivery fails.
	RESEND_API_KEY: {
		description: 'Optional Resend API key for contact message notifications.',
		schema: (value) => value ?? ''
	},
	CONTACT_EMAIL_FROM: {
		description: 'Optional verified sender address for contact notifications.',
		schema: (value) => value ?? ''
	},
	CONTACT_EMAIL_TO: {
		description: 'Optional comma-separated recipient list for contact notifications.',
		schema: (value) => value ?? ''
	},
	CONTACT_ADMIN_EMAILS: {
		description:
			'Optional comma-separated account emails allowed to retry notifications in the app. Defaults to CONTACT_EMAIL_TO recipients.',
		schema: (value) => value ?? ''
	},
	APP_URL: {
		description:
			'Optional canonical public origin used in contact reply-email verification links (for example https://your-qirshly-deployment.example).',
		schema: (value) => value ?? ''
	}
});
