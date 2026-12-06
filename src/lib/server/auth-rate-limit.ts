import { eq, lte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { authRateLimits } from '#lib/server/db/schema.js';
import { createAuthRateLimitKey } from '#lib/server/db/auth.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const ENTRY_RETENTION_MS = 24 * 60 * 60 * 1000;
const MAX_ACCOUNT_FAILURES = 10;

type AuthAction = 'sign-in' | 'sign-up';

export async function checkAuthRateLimit(action: AuthAction, clientAddress: string) {
	const now = new Date();
	const windowResetAt = new Date(now.getTime() - WINDOW_MS);
	const key = createAuthRateLimitKey(action, clientAddress);

	await db
		.delete(authRateLimits)
		.where(lte(authRateLimits.windowStartedAt, new Date(now.getTime() - ENTRY_RETENTION_MS)));

	const [entry] = await db
		.insert(authRateLimits)
		.values({ key, windowStartedAt: now, attempts: 1 })
		.onConflictDoUpdate({
			target: authRateLimits.key,
			set: {
				windowStartedAt: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${windowResetAt} THEN ${now} ELSE ${authRateLimits.windowStartedAt} END`,
				attempts: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${windowResetAt} THEN 1 ELSE ${authRateLimits.attempts} + 1 END`
			}
		})
		.returning({
			attempts: authRateLimits.attempts,
			windowStartedAt: authRateLimits.windowStartedAt
		});

	if (!entry) throw new Error('Failed to update authentication rate limit.');

	return {
		allowed: entry.attempts <= MAX_ATTEMPTS,
		retryAfterSeconds: Math.max(
			1,
			Math.ceil((entry.windowStartedAt.getTime() + WINDOW_MS - now.getTime()) / 1000)
		)
	};
}

function getAccountRateLimitKey(accountName: string): string {
	return createAuthRateLimitKey('sign-in-account', accountName);
}

export async function checkSignInAccountRateLimit(accountName: string) {
	const now = new Date();
	const windowResetAt = new Date(now.getTime() - WINDOW_MS);
	const key = getAccountRateLimitKey(accountName);
	const [entry] = await db.select().from(authRateLimits).where(eq(authRateLimits.key, key));

	if (!entry || entry.windowStartedAt <= windowResetAt) {
		return { allowed: true, retryAfterSeconds: WINDOW_MS / 1000 };
	}

	return {
		allowed: entry.attempts < MAX_ACCOUNT_FAILURES,
		retryAfterSeconds: Math.max(
			1,
			Math.ceil((entry.windowStartedAt.getTime() + WINDOW_MS - now.getTime()) / 1000)
		)
	};
}

export async function recordFailedSignIn(accountName: string): Promise<void> {
	const now = new Date();
	const windowResetAt = new Date(now.getTime() - WINDOW_MS);
	const key = getAccountRateLimitKey(accountName);
	const [entry] = await db
		.insert(authRateLimits)
		.values({ key, windowStartedAt: now, attempts: 1 })
		.onConflictDoUpdate({
			target: authRateLimits.key,
			set: {
				windowStartedAt: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${windowResetAt} THEN ${now} ELSE ${authRateLimits.windowStartedAt} END`,
				attempts: sql`CASE WHEN ${authRateLimits.windowStartedAt} <= ${windowResetAt} THEN 1 ELSE ${authRateLimits.attempts} + 1 END`
			}
		})
		.returning({ attempts: authRateLimits.attempts });

	if (!entry) throw new Error('Failed to update sign-in account rate limit.');
}

export async function clearSignInAccountFailures(accountName: string): Promise<void> {
	await db
		.delete(authRateLimits)
		.where(eq(authRateLimits.key, getAccountRateLimitKey(accountName)));
}
