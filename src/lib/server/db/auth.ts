import crypto from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { AUTH_SECRET } from '$app/env/private';

import { eq } from 'drizzle-orm';
import { db } from './index.js';
import { users } from './schema.js';

export const SESSION_COOKIE_NAME = 'qirshly_session';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

const authSecret = AUTH_SECRET;
if (!authSecret || Buffer.byteLength(authSecret, 'utf8') < 32) {
	throw new Error('AUTH_SECRET must be set to a random value of at least 32 bytes.');
}

export function createAuthRateLimitKey(scope: string, clientAddress: string): string {
	return crypto.createHmac('sha256', authSecret).update(`${scope}:${clientAddress}`).digest('hex');
}

export function hashPassword(password: string): string {
	const salt = crypto.randomBytes(16).toString('hex');
	const derived = crypto.scryptSync(password, salt, 64).toString('hex');
	return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
	const parts = storedHash.split(':');
	if (parts.length !== 2) return false;

	const [salt, originalHex] = parts;
	const originalBuf = Buffer.from(originalHex, 'hex');
	const derivedBuf = crypto.scryptSync(password, salt, 64);

	if (originalBuf.length !== derivedBuf.length) return false;
	return crypto.timingSafeEqual(originalBuf, derivedBuf);
}

interface SessionPayload {
	userId: number;
	exp: number;
}

function signValue(encodedPayload: string): string {
	return crypto.createHmac('sha256', authSecret).update(encodedPayload).digest('base64url');
}

export function createSessionCookie(cookies: Cookies, userId: number): void {
	const payload: SessionPayload = {
		userId,
		exp: Math.floor(Date.now() / 1000) + MAX_AGE_SECONDS
	};
	const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
	const signature = signValue(encoded);
	const token = `${encoded}.${signature}`;

	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: MAX_AGE_SECONDS
	});
}

export function clearSessionCookie(cookies: Cookies): void {
	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

export function getSessionUserId(cookies: Cookies): number | null {
	const token = cookies.get(SESSION_COOKIE_NAME);
	if (!token) return null;

	const dotIndex = token.indexOf('.');
	if (dotIndex === -1) return null;

	const encoded = token.slice(0, dotIndex);
	const signature = token.slice(dotIndex + 1);
	const expectedSig = signValue(encoded);

	const sigBuf = Buffer.from(signature);
	const expectedBuf = Buffer.from(expectedSig);
	if (sigBuf.length !== expectedBuf.length) return null;
	if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

	try {
		const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;

		if (
			typeof parsed.userId !== 'number' ||
			typeof parsed.exp !== 'number' ||
			parsed.exp < Math.floor(Date.now() / 1000)
		) {
			return null;
		}
		return parsed.userId;
	} catch {
		return null;
	}
}

export async function getUserById(id: number) {
	const [user] = await db.select().from(users).where(eq(users.id, id));
	return user ?? null;
}

export async function getUserByName(name: string) {
	const [user] = await db.select().from(users).where(eq(users.name, name));
	return user ?? null;
}

export async function getUserByEmail(email: string) {
	const [user] = await db.select().from(users).where(eq(users.email, email));
	return user ?? null;
}
