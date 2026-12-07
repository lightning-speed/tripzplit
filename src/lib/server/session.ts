import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import type { SessionUser } from './auth';
import { getServerConfig } from './config';
import type { CreatedSession } from './auth';

const SESSION_DAYS = 7;
const USER_COOKIE_SUFFIX = '_user';

interface SessionPayload {
	v: 1;
	uid: string;
	name: string;
	email: string;
	guest: boolean;
	verified: boolean;
	exp: number;
}

function userCookieName(config = getServerConfig()): string {
	return `${config.sessionCookieName}${USER_COOKIE_SUFFIX}`;
}

function sign(value: string, secret: string): string {
	return createHmac('sha256', secret).update(value).digest('base64url');
}

function encode(payload: SessionPayload, secret: string): string {
	const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
	return `${body}.${sign(body, secret)}`;
}

function decode(value: string, secret: string): SessionPayload | null {
	const [body, signature] = value.split('.');
	if (!body || !signature) return null;
	const expected = sign(body, secret);
	const received = Buffer.from(signature, 'utf8');
	const wanted = Buffer.from(expected, 'utf8');
	if (received.length !== wanted.length || !timingSafeEqual(received, wanted)) return null;
	try {
		const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
		if (payload.v !== 1) return null;
		if (typeof payload.uid !== 'string' || !payload.uid) return null;
		if (typeof payload.exp !== 'number' || payload.exp <= Date.now()) return null;
		return payload;
	} catch {
		return null;
	}
}

export function toPayload(user: SessionUser): SessionPayload {
	return {
		v: 1,
		uid: user.id,
		name: user.name,
		email: user.email,
		guest: user.isGuest,
		verified: user.emailVerified,
		exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000
	};
}

export interface SessionCookies {
	user: SessionUser;
	appwriteSecret: string;
}

/**
 * Two cookies:
 *  - `<name>`: the Appwrite session secret, httpOnly, used only to revoke the
 *    session on sign-out.
 *  - `<name>_user`: a small HMAC-signed identity cookie. Hooks trust this to
 *    avoid an Appwrite `account.get()` on every page view (quota-friendly),
 *    while still refusing forged or expired identities.
 */
function userCookieOptions() {
	const config = getServerConfig();
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: config.isProduction,
		maxAge: SESSION_DAYS * 24 * 60 * 60
	};
}

function setSessionUser(cookies: Cookies, user: SessionUser): void {
	const config = getServerConfig();
	cookies.set(
		userCookieName(config),
		encode(toPayload(user), config.sessionSecret),
		userCookieOptions()
	);
}

export function setSessionCookies(cookies: Cookies, session: CreatedSession): void {
	const config = getServerConfig();
	cookies.set(config.sessionCookieName, session.secret, userCookieOptions());
	setSessionUser(cookies, session.user);
}

/** Keep the signed nav-bar identity in step with a saved profile name. */
export function updateSessionUserName(cookies: Cookies, name: string): void {
	const current = readSessionUser(cookies);
	if (!current) return;
	setSessionUser(cookies, { ...current, name });
}

export function readSessionUser(cookies: Cookies): SessionUser | null {
	const config = getServerConfig();
	if (!config.sessionSecret) return null;
	const raw = cookies.get(userCookieName(config));
	if (!raw) return null;
	const payload = decode(raw, config.sessionSecret);
	if (!payload) {
		cookies.delete(userCookieName(config), { path: '/' });
		return null;
	}
	return {
		id: payload.uid,
		name: payload.name,
		email: payload.email,
		isGuest: payload.guest,
		emailVerified: payload.verified
	};
}

export function readAppwriteSecret(cookies: Cookies): string | null {
	const config = getServerConfig();
	return cookies.get(config.sessionCookieName) ?? null;
}

export function clearSessionCookies(cookies: Cookies): void {
	const config = getServerConfig();
	cookies.delete(config.sessionCookieName, { path: '/' });
	cookies.delete(userCookieName(config), { path: '/' });
}

/** Test seam: verify a signed cookie without touching SvelteKit's Cookies. */
export function signSessionForTest(user: SessionUser, secret: string): string {
	return encode(toPayload(user), secret);
}

export function readSessionForTest(value: string, secret: string): SessionUser | null {
	const payload = decode(value, secret);
	if (!payload) return null;
	return {
		id: payload.uid,
		name: payload.name,
		email: payload.email,
		isGuest: payload.guest,
		emailVerified: payload.verified
	};
}
