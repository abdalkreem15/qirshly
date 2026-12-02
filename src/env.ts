import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'The database connection string.' },
	AUTH_SECRET: { description: 'Secret for signing session cookies.' }
});
