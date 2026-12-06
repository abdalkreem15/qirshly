import crypto from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { AUTH_SECRET } from '$app/env/private';

import { and, eq, gt, lte } from 'drizzle-orm';
import { db } from './index.js';
import { sessions, users } from './schema.js';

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

function hashSessionToken(token: string): string {
	return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createSessionCookie(cookies: Cookies, userId: number): Promise<void> {
	const token = crypto.randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + MAX_AGE_SECONDS * 1000);

	await db.delete(sessions).where(lte(sessions.expiresAt, new Date()));
	await db.insert(sessions).values({
		tokenHash: hashSessionToken(token),
		userId,
		expiresAt
	});

	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: process.env.NODE_ENV === 'production',
		maxAge: MAX_AGE_SECONDS
	});
}

export async function clearSessionCookie(cookies: Cookies): Promise<void> {
	const token = cookies.get(SESSION_COOKIE_NAME);
	if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
		await db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(token)));
	}

	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

export async function getSessionUserId(cookies: Cookies): Promise<number | null> {
	const token = cookies.get(SESSION_COOKIE_NAME);
	if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

	const [session] = await db
		.select({ userId: sessions.userId })
		.from(sessions)
		.where(
			and(eq(sessions.tokenHash, hashSessionToken(token)), gt(sessions.expiresAt, new Date()))
		);

	return session?.userId ?? null;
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
