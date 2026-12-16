import crypto from 'node:crypto';
import { CONTACT_EMAIL_VERIFICATION_TTL_SECONDS } from '#lib/contact.js';

export const CONTACT_EMAIL_VERIFICATION_COOKIE = 'qirshly_contact_email_proof';
export const CONTACT_EMAIL_VERIFICATION_TOKEN_TTL_SECONDS = CONTACT_EMAIL_VERIFICATION_TTL_SECONDS;

const SECRET_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Creates a 256-bit URL-safe token for verification links or browser proofs.
 * Only the SHA-256 hash is ever persisted or looked up.
 */
export const createContactVerificationSecret = (): string =>
	crypto.randomBytes(32).toString('base64url');

export const hashContactVerificationSecret = (secret: string): string =>
	crypto.createHash('sha256').update(secret).digest('hex');

export const isValidContactVerificationSecret = (value: string | null | undefined): boolean =>
	typeof value === 'string' && SECRET_PATTERN.test(value);
