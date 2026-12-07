import type { Cookies } from '@sveltejs/kit';
import { getServerConfig } from './config';
import type { FlashMessage } from '#lib/ui/flash-type';

export type { FlashMessage };

function cookieName(): string {
	return `${getServerConfig().sessionCookieName}_flash`;
}

/** A one-shot message; the hook reads and clears it on the next request. */
export function setFlash(cookies: Cookies, flash: FlashMessage): void {
	cookies.set(cookieName(), Buffer.from(JSON.stringify(flash), 'utf8').toString('base64url'), {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: getServerConfig().isProduction,
		maxAge: 60
	});
}

export function readFlash(cookies: Cookies): FlashMessage | null {
	const raw = cookies.get(cookieName());
	if (!raw) return null;
	cookies.delete(cookieName(), { path: '/' });
	try {
		const value = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as FlashMessage;
		if (value.type !== 'success' && value.type !== 'error' && value.type !== 'info') return null;
		if (typeof value.message !== 'string' || value.message.length > 500) return null;
		return value;
	} catch {
		return null;
	}
}
