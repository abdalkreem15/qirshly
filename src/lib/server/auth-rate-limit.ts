import { lte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { authRateLimits } from '#lib/server/db/schema.js';
import { createAuthRateLimitKey } from '#lib/server/db/auth.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const ENTRY_RETENTION_MS = 24 * 60 * 60 * 1000;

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
