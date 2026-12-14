import crypto from 'node:crypto';
import { dev } from '$app/env';
import type { Cookies } from '@sveltejs/kit';
import { AUTH_SECRET } from '$app/env/private';

import { and, eq, getTableColumns, gt, inArray, lte, sql } from 'drizzle-orm';
import { db } from './index.js';
import { sessions, users, type User } from './schema.js';

export const SESSION_COOKIE_NAME = 'qirshly_session';
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
const SESSION_ROTATION_INTERVAL_MS = 60 * 60 * 24 * 5 * 1000;
const SESSION_ROTATION_GRACE_MS = 60 * 1000;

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

// Computed once at startup; used so unknown accounts still pay the scrypt cost,
// removing the login timing difference between existing and non-existing users.
export const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(32).toString('base64'));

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

function getRotatedSessionToken(tokenHash: string): string {
	return crypto
		.createHmac('sha256', authSecret)
		.update(`session-rotation:${tokenHash}`)
		.digest('base64url');
}

function setSessionCookie(cookies: Cookies, token: string): void {
	cookies.set(SESSION_COOKIE_NAME, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		maxAge: MAX_AGE_SECONDS
	});
}

export async function createSessionCookie(cookies: Cookies, userId: string): Promise<void> {
	const token = crypto.randomBytes(32).toString('base64url');
	const expiresAt = new Date(Date.now() + MAX_AGE_SECONDS * 1000);

	await db.delete(sessions).where(lte(sessions.expiresAt, new Date()));
	await db.insert(sessions).values({
		tokenHash: hashSessionToken(token),
		userId,
		expiresAt
	});

	setSessionCookie(cookies, token);
}

export async function clearSessionCookie(cookies: Cookies): Promise<void> {
	const token = cookies.get(SESSION_COOKIE_NAME);
	if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
		const tokenHash = hashSessionToken(token);
		const rotatedTokenHash = hashSessionToken(getRotatedSessionToken(tokenHash));
		await db.delete(sessions).where(inArray(sessions.tokenHash, [tokenHash, rotatedTokenHash]));
	}

	cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
}

const userColumns = getTableColumns(users);

/**
 * Resolves the session and its user in a single round trip. Session rotation
 * happens after the join, so the common request only touches the database once.
 */
export async function getSessionUser(cookies: Cookies): Promise<User | null> {
	const token = cookies.get(SESSION_COOKIE_NAME);
	if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;

	const now = new Date();
	const tokenHash = hashSessionToken(token);
	const rotatedToken = getRotatedSessionToken(tokenHash);
	const rotatedTokenHash = hashSessionToken(rotatedToken);

	const [session] = await db
		.select({ user: userColumns, createdAt: sessions.createdAt })
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
		.limit(1);

	if (session) {
		if (now.getTime() - session.createdAt.getTime() < SESSION_ROTATION_INTERVAL_MS) {
			return session.user;
		}

		// Stable derivation makes simultaneous requests set the same replacement cookie.
		const [rotatedSession] = await db
			.update(sessions)
			.set({
				tokenHash: rotatedTokenHash,
				createdAt: now,
				expiresAt: new Date(now.getTime() + MAX_AGE_SECONDS * 1000)
			})
			.where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
			.returning({ userId: sessions.userId });

		if (rotatedSession) {
			setSessionCookie(cookies, rotatedToken);
			return session.user;
		}

		const [concurrentRotation] = await db
			.select({ user: userColumns })
			.from(sessions)
			.innerJoin(users, eq(users.id, sessions.userId))
			.where(and(eq(sessions.tokenHash, rotatedTokenHash), gt(sessions.expiresAt, now)))
			.limit(1);

		if (concurrentRotation) {
			setSessionCookie(cookies, rotatedToken);
			return concurrentRotation.user;
		}

		return null;
	}

	const [recentlyRotatedSession] = await db
		.select({ user: userColumns })
		.from(sessions)
		.innerJoin(users, eq(users.id, sessions.userId))
		.where(
			and(
				eq(sessions.tokenHash, rotatedTokenHash),
				gt(sessions.expiresAt, now),
				gt(sessions.createdAt, new Date(now.getTime() - SESSION_ROTATION_GRACE_MS))
			)
		)
		.limit(1);

	if (!recentlyRotatedSession) return null;

	setSessionCookie(cookies, rotatedToken);
	return recentlyRotatedSession.user;
}

export async function getSessionUserId(cookies: Cookies): Promise<string | null> {
	return (await getSessionUser(cookies))?.id ?? null;
}

export async function getUserById(id: string) {
	const [user] = await db.select().from(users).where(eq(users.id, id));
	return user ?? null;
}

export async function getUserByName(name: string) {
	const [user] = await db
		.select()
		.from(users)
		.where(sql`lower(${users.name}) = lower(${name})`);
	return user ?? null;
}

export async function getUserByEmail(email: string) {
	const [user] = await db
		.select()
		.from(users)
		.where(sql`lower(${users.email}) = lower(${email})`);
	return user ?? null;
}
