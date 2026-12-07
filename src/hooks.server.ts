import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { readFlash } from './lib/server/flash';
import { getServerConfig } from './lib/server/config';
import { readSessionUser } from './lib/server/session';

export const handle: Handle = async ({ event, resolve }) => {
	const config = getServerConfig();
	event.locals.user = readSessionUser(event.cookies);
	event.locals.flash = readFlash(event.cookies);
	event.locals.config = { appName: config.appName, appUrl: config.appUrl };

	const response = await resolve(event, {
		filterSerializedResponseHeaders: (name) =>
			name === 'content-type' || name === 'cache-control' || name === 'etag'
	});

	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('X-Frame-Options', 'DENY');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
	response.headers.set(
		'Permissions-Policy',
		'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
	);
	if (config.isProduction) {
		response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	}
	return response;
};

export const handleError: HandleServerError = ({ kind, error, event }) => {
	const id = crypto.randomUUID().slice(0, 8);
	const status =
		kind === 'app'
			? error.status
			: kind === 'framework'
				? error.status
				: kind === 'validation'
					? 400
					: 500;
	if (status >= 500) {
		console.error(`[error ${id}] ${event.request.method} ${event.url.pathname}`, error);
	}
	return {
		message:
			status >= 500
				? `Something went wrong on our side. Reference ${id}. Please try again.`
				: 'That page could not be loaded.'
	};
};
