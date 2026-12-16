import { eq, lte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { authRateLimits } from '#lib/server/db/schema.js';
import { createAuthRateLimitKey } from '#lib/server/db/auth.js';

const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const ENTRY_RETENTION_MS = 24 * 60 * 60 * 1000;
const MAX_ACCOUNT_FAILURES = 10;

// Contact submissions use fixed windows anchored at the first successful
// submission after the previous window expires. Rejected attempts do not
// extend a window or consume either allowance. The atomic check and increment
// happen in the submit_contact_message database function.
export const CONTACT_IP_RATE_LIMIT = {
	scope: 'contact-ip',
	// Shared routers and carrier NAT can put many legitimate users behind one
	// IP, so keep the per-IP ceiling generous while the per-account daily cap
	// still limits signed-in abuse.
	limit: 25,
	windowSeconds: 60 * 60
} as const;
export const CONTACT_ACCOUNT_RATE_LIMIT = {
	scope: 'contact-account',
	limit: 5,
	windowSeconds: 24 * 60 * 60
} as const;
export const CONTACT_EMAIL_VERIFICATION_IP_RATE_LIMIT = {
	scope: 'contact-verify-ip',
	limit: 10,
	windowSeconds: 60 * 60
} as const;
export const CONTACT_EMAIL_VERIFICATION_EMAIL_RATE_LIMIT = {
	scope: 'contact-verify-email',
	limit: 3,
	windowSeconds: 15 * 60
} as const;

type AuthAction = 'sign-in' | 'sign-up' | 'delete-account';

export interface ContactRateLimitKeys {
	ipKey: string;
	accountKey: string | null;
}

export interface ContactVerificationRateLimitKeys {
	ipKey: string;
	emailKey: string;
}

export function createContactRateLimitKeys(
	clientAddress: string,
	userId: string | null
): ContactRateLimitKeys {
	return {
		ipKey: createAuthRateLimitKey(CONTACT_IP_RATE_LIMIT.scope, clientAddress),
		accountKey: userId ? createAuthRateLimitKey(CONTACT_ACCOUNT_RATE_LIMIT.scope, userId) : null
	};
}

export function createContactVerificationRateLimitKeys(
	clientAddress: string,
	email: string
): ContactVerificationRateLimitKeys {
	return {
		ipKey: createAuthRateLimitKey(CONTACT_EMAIL_VERIFICATION_IP_RATE_LIMIT.scope, clientAddress),
		emailKey: createAuthRateLimitKey(CONTACT_EMAIL_VERIFICATION_EMAIL_RATE_LIMIT.scope, email)
	};
}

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

export async function clearAuthRateLimit(action: AuthAction, clientAddress: string): Promise<void> {
	await db
		.delete(authRateLimits)
		.where(eq(authRateLimits.key, createAuthRateLimitKey(action, clientAddress)));
}

// Scope account throttling to the requesting address. A global per-account
// counter would let anyone lock a known user out by submitting wrong passwords.
// The per-IP limiter still caps guessing from any single source.
function getAccountRateLimitKey(accountName: string, clientAddress: string): string {
	return createAuthRateLimitKey('sign-in-account', `${accountName}:${clientAddress}`);
}

export async function reserveSignInAttempt(accountName: string, clientAddress: string) {
	const now = new Date();
	const windowResetAt = new Date(now.getTime() - WINDOW_MS);
	const key = getAccountRateLimitKey(accountName, clientAddress);

	// Atomically increment the counter before verifying the password so concurrent
	// requests cannot all read the pre-threshold value and bypass the cap.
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

	if (!entry) throw new Error('Failed to update sign-in account rate limit.');

	return {
		allowed: entry.attempts <= MAX_ACCOUNT_FAILURES,
		retryAfterSeconds: Math.max(
			1,
			Math.ceil((entry.windowStartedAt.getTime() + WINDOW_MS - now.getTime()) / 1000)
		)
	};
}

export async function clearSignInAccountFailures(
	accountName: string,
	clientAddress: string
): Promise<void> {
	await db
		.delete(authRateLimits)
		.where(eq(authRateLimits.key, getAccountRateLimitKey(accountName, clientAddress)));
}
