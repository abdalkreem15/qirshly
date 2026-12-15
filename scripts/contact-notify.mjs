import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The app reads environment variables through SvelteKit. This small loader lets
// the operator command use the same .env file without an extra dependency.
const loadDotEnv = () => {
	const envPath = resolve(process.cwd(), '.env');
	if (!existsSync(envPath)) return;

	for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
		const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
		if (!match || process.env[match[1]] !== undefined) continue;

		let value = match[2].trim();
		if (
			(value.startsWith('"') && value.endsWith('"')) ||
			(value.startsWith("'") && value.endsWith("'"))
		) {
			value = value.slice(1, -1);
		}
		process.env[match[1]] = value;
	}
};

loadDotEnv();

const appUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
const secret = (process.env.CRON_SECRET ?? '').trim();

if (!appUrl || !secret) {
	console.error(
		'Set APP_URL (for example https://qirshly.example) and CRON_SECRET before retrying notifications.'
	);
	process.exit(1);
}

try {
	const response = await fetch(`${appUrl}/api/cron/contact-notifications`, {
		headers: {
			Accept: 'application/json',
			Authorization: `Bearer ${secret}`
		}
	});

	let result = null;
	try {
		result = await response.json();
	} catch {
		// Handled below as an unsuccessful request without exposing response data.
	}

	if (!response.ok) {
		console.error(`Notification retry request failed with HTTP ${response.status}.`);
		process.exit(1);
	}

	if (!result || typeof result !== 'object') {
		console.error('Notification retry returned an unexpected response.');
		process.exit(1);
	}

	if (!result.configured) {
		console.error(
			'Contact email notifications are disabled. Set RESEND_API_KEY, CONTACT_EMAIL_FROM, and CONTACT_EMAIL_TO together.'
		);
		process.exit(2);
	}

	console.log(
		`Contact notifications: ${result.claimed} claimed, ${result.sent} sent, ${result.failed} failed, ${result.errors} errors.`
	);

	if (Number(result.failed) > 0 || Number(result.errors) > 0) {
		process.exitCode = 1;
	}
} catch {
	console.error(
		'Could not reach the contact notification endpoint. Check APP_URL and connectivity.'
	);
	process.exit(1);
}
