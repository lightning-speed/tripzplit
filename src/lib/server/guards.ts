import { redirect } from '@sveltejs/kit';
import type { SessionUser } from './auth';
import { AppError } from './errors';

/** Only same-origin absolute paths are valid post-login destinations. */
export function safeNext(raw: string | null | undefined, fallback = '/app'): string {
	if (!raw) return fallback;
	if (!raw.startsWith('/')) return fallback;
	if (raw.startsWith('//')) return fallback;
	if (raw.startsWith('/login') || raw.startsWith('/signup') || raw.startsWith('/logout')) {
		return fallback;
	}
	return raw;
}

export function loginUrl(url: URL): string {
	const next = `${url.pathname}${url.search}`;
	return `/login?next=${encodeURIComponent(next)}`;
}

/** For loads: send signed-out visitors to the login page. */
export function requireUserForPage(locals: App.Locals, url: URL): SessionUser {
	if (!locals.user) redirect(303, loginUrl(url));
	return locals.user;
}

/** For actions: a session that expired mid-edit still gets a useful redirect. */
export function requireUserForAction(locals: App.Locals, _url: URL): SessionUser {
	if (!locals.user) {
		throw new AppError(401, 'Your session expired. Sign in again, then retry your change.');
	}
	return locals.user;
}
