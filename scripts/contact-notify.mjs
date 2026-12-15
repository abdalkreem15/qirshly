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

const printUsage = () => {
	console.log(`Usage: npm run contact:notify -- [options]

Options:
  --limit <1-50>      Maximum number of pending or failed notifications to retry (default: 10)
  --message <uuid>    Retry only the contact message with this ID
  -h, --help          Show this help

Environment:
  APP_URL       Base URL of the deployed app (or local dev server)
  CRON_SECRET   Bearer token configured on the server`);
};

const parseIntegerFlag = (value, name) => {
	if (!/^\d+$/.test(value)) {
		console.error(`${name} must be a whole number.`);
		process.exit(1);
	}
	return Number(value);
};

const args = process.argv.slice(2);
let limit = null;
let messageId = null;

for (let index = 0; index < args.length; index += 1) {
	const arg = args[index];

	if (arg === '-h' || arg === '--help') {
		printUsage();
		process.exit(0);
	}

	if (arg === '--limit' || arg.startsWith('--limit=')) {
		const rawValue = arg === '--limit' ? args[++index] : arg.slice('--limit='.length);
		if (rawValue === undefined || rawValue === '') {
			console.error('--limit requires a value between 1 and 50.');
			process.exit(1);
		}
		limit = parseIntegerFlag(rawValue, '--limit');
		if (limit < 1 || limit > 50) {
			console.error('--limit must be between 1 and 50.');
			process.exit(1);
		}
		continue;
	}

	if (arg === '--message' || arg.startsWith('--message=')) {
		const rawValue = arg === '--message' ? args[++index] : arg.slice('--message='.length);
		if (rawValue === undefined || rawValue === '') {
			console.error('--message requires a contact message UUID.');
			process.exit(1);
		}
		if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawValue)) {
			console.error('--message must be a valid UUID.');
			process.exit(1);
		}
		messageId = rawValue.toLowerCase();
		continue;
	}

	console.error(`Unknown option: ${arg}`);
	printUsage();
	process.exit(1);
}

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
	const endpoint = new URL(`${appUrl}/api/cron/contact-notifications`);
	if (limit !== null) endpoint.searchParams.set('limit', String(limit));
	if (messageId !== null) endpoint.searchParams.set('messageId', messageId);

	const response = await fetch(endpoint, {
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

	if (Number(result.claimed) === 0) {
		console.log('No eligible pending or failed notifications were found to retry.');
	} else {
		console.log(
			`Contact notifications: ${result.claimed} claimed, ${result.sent} sent, ${result.failed} failed, ${result.errors} errors.`
		);
	}

	if (Number(result.failed) > 0 || Number(result.errors) > 0) {
		process.exitCode = 1;
	}
} catch {
	console.error(
		'Could not reach the contact notification endpoint. Check APP_URL and connectivity.'
	);
	process.exit(1);
}
