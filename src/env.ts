import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'The database connection string.' },
	AUTH_SECRET: { description: 'Secret for signing session cookies.' },
	CRON_SECRET: {
		description: 'Bearer token that protects the scheduled base-income endpoint.',
		// Optional: when unset, the endpoint is only reachable in development.
		schema: (value) => value ?? ''
	}
});
