import { dev } from '$app/env';
import { sql } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import {
	CONTACT_EMAIL_PROOF_TTL_SECONDS,
	CONTACT_EMAIL_VERIFICATION_TTL_SECONDS
} from '#lib/contact.js';
import {
	CONTACT_EMAIL_VERIFICATION_EMAIL_RATE_LIMIT,
	CONTACT_EMAIL_VERIFICATION_IP_RATE_LIMIT,
	createContactVerificationRateLimitKeys
} from '#lib/server/auth-rate-limit.js';
import {
	CONTACT_EMAIL_VERIFICATION_COOKIE,
	createContactVerificationSecret,
	hashContactVerificationSecret,
	isValidContactVerificationSecret
} from '#lib/server/contact-verification.js';
import { db } from '#lib/server/db/index.js';

export { CONTACT_EMAIL_VERIFICATION_COOKIE };

interface IssueRateLimitRow {
	outcome: string;
	retry_after_seconds: number | string | null;
}

interface VerifyTokenRow {
	outcome: string;
	email: string | null;
}

interface ProofRow {
	email: string;
}

export type IssueContactEmailVerificationResult =
	| { outcome: 'issued'; token: string; tokenHash: string }
	| { outcome: 'rate_limited'; retryAfterSeconds: number };

export type VerifyContactEmailTokenResult =
	{ outcome: 'verified'; email: string; proofToken: string } | { outcome: 'invalid' };

export const issueContactEmailVerification = async (input: {
	email: string;
	clientAddress: string;
}): Promise<IssueContactEmailVerificationResult> => {
	const token = createContactVerificationSecret();
	const tokenHash = hashContactVerificationSecret(token);
	const { ipKey, emailKey } = createContactVerificationRateLimitKeys(
		input.clientAddress,
		input.email
	);

	// TEMPORARY local-testing bypass: verification requests are unlimited in
	// development. Production continues to enforce the configured limits.
	const ipLimit = dev ? 1_000_000 : CONTACT_EMAIL_VERIFICATION_IP_RATE_LIMIT.limit;
	const emailLimit = dev ? 1_000_000 : CONTACT_EMAIL_VERIFICATION_EMAIL_RATE_LIMIT.limit;

	const result = await db.execute(sql`
		SELECT outcome, retry_after_seconds
		FROM issue_contact_email_verification(
			${input.email},
			${tokenHash},
			${ipKey},
			${emailKey},
			${ipLimit},
			${CONTACT_EMAIL_VERIFICATION_IP_RATE_LIMIT.windowSeconds},
			${emailLimit},
			${CONTACT_EMAIL_VERIFICATION_EMAIL_RATE_LIMIT.windowSeconds},
			${CONTACT_EMAIL_VERIFICATION_TTL_SECONDS}
		)
	`);

	const row = result.rows[0] as unknown as IssueRateLimitRow | undefined;
	if (!row) throw new Error('Contact email verification issuance returned no result.');

	if (row.outcome === 'rate_limited') {
		return {
			outcome: 'rate_limited',
			retryAfterSeconds: Math.max(1, Number(row.retry_after_seconds) || 1)
		};
	}

	if (row.outcome === 'issued') {
		return { outcome: 'issued', token, tokenHash };
	}

	throw new Error('Contact email verification issuance returned an unexpected result.');
};

export const revokeContactEmailVerificationToken = async (tokenHash: string): Promise<void> => {
	await db.execute(sql`
		DELETE FROM contact_email_verifications
		WHERE token_hash = ${tokenHash}
			AND consumed_at IS NULL
	`);
};

export const verifyContactEmailToken = async (
	token: string
): Promise<VerifyContactEmailTokenResult> => {
	if (!isValidContactVerificationSecret(token)) return { outcome: 'invalid' };

	const proofToken = createContactVerificationSecret();
	const tokenHash = hashContactVerificationSecret(token);
	const proofHash = hashContactVerificationSecret(proofToken);

	const result = await db.execute(sql`
		SELECT outcome, email
		FROM verify_contact_email_token(
			${tokenHash},
			${proofHash},
			${CONTACT_EMAIL_PROOF_TTL_SECONDS}
		)
	`);

	const row = result.rows[0] as unknown as VerifyTokenRow | undefined;
	if (!row) throw new Error('Contact email verification returned no result.');

	if (row.outcome === 'verified' && row.email) {
		return { outcome: 'verified', email: row.email, proofToken };
	}

	return { outcome: 'invalid' };
};

export const getVerifiedContactEmail = async (proofToken: string): Promise<string | null> => {
	if (!isValidContactVerificationSecret(proofToken)) return null;

	const proofHash = hashContactVerificationSecret(proofToken);
	const result = await db.execute(sql`
		SELECT email
		FROM contact_email_verifications
		WHERE proof_hash = ${proofHash}
			AND consumed_at IS NOT NULL
			AND used_at IS NULL
			AND proof_expires_at > clock_timestamp()
		LIMIT 1
	`);

	const row = result.rows[0] as unknown as ProofRow | undefined;
	return row?.email ?? null;
};

export const deleteContactEmailProof = async (proofToken: string): Promise<void> => {
	if (!isValidContactVerificationSecret(proofToken)) return;
	const proofHash = hashContactVerificationSecret(proofToken);
	await db.execute(sql`
		DELETE FROM contact_email_verifications
		WHERE proof_hash = ${proofHash}
	`);
};

export const cleanupContactEmailVerifications = async (): Promise<number> => {
	const result = await db.execute(sql`SELECT cleanup_contact_email_verifications() AS deleted`);
	const row = result.rows[0] as unknown as { deleted: number | string } | undefined;
	return Number(row?.deleted ?? 0);
};

export const readContactProofCookie = (cookies: Cookies): string | null =>
	cookies.get(CONTACT_EMAIL_VERIFICATION_COOKIE) ?? null;

export const setContactProofCookie = (cookies: Cookies, proofToken: string): void => {
	// Session cookie (no maxAge) plus the server-side proof expiry: closing the
	// browser ends the verified state, and the proof expires after 30 minutes.
	cookies.set(CONTACT_EMAIL_VERIFICATION_COOKIE, proofToken, {
		path: '/contact',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev
	});
};

export const clearContactProofCookie = (cookies: Cookies): void => {
	cookies.delete(CONTACT_EMAIL_VERIFICATION_COOKIE, { path: '/contact' });
};
