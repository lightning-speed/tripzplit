import { isRedirect, redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { startGuestSession, updateAccountName } from '#lib/server/auth';
import { getServerConfig } from '#lib/server/config';
import { AppError } from '#lib/server/errors';
import { setFlash } from '#lib/server/flash';
import { checkRateLimit } from '#lib/server/rate-limit';
import { setSessionCookies } from '#lib/server/session';
import { createDemoTrip } from '#lib/server/services/demo';
import { getStore } from '#lib/server/store';

function clientKey(getClientAddress: () => string): string {
	try {
		return getClientAddress();
	} catch {
		return 'unknown';
	}
}

export const POST: RequestHandler = async ({ locals, cookies, getClientAddress }) => {
	const config = getServerConfig();
	if (!config.apiKey && config.isProduction) {
		throw new AppError(503, 'The demo backend is not configured yet.');
	}

	try {
		checkRateLimit(`demo:${clientKey(getClientAddress)}`, 8, 10 * 60_000);
	} catch (error) {
		setFlash(cookies, {
			type: 'error',
			message: error instanceof AppError ? error.message : 'Please wait a moment and try again.'
		});
		redirect(303, '/');
	}

	try {
		let user = locals.user;
		if (!user) {
			const session = await startGuestSession();
			// The demo story casts the visitor as Aman; keep the nav bar and
			// audit log consistent with that role.
			user = { ...session.user, name: 'Aman' };
			setSessionCookies(cookies, { ...session, user });
			await updateAccountName(user.id, user.name);
		}
		const { trip } = await createDemoTrip(getStore(), user);
		setFlash(cookies, {
			type: 'success',
			message: 'Your demo trip is ready. You are Aman, the trip admin.'
		});
		redirect(303, `/app/${trip.id}`);
	} catch (error) {
		if (isRedirect(error)) throw error;
		if (error instanceof AppError && error.status === 503) {
			setFlash(cookies, { type: 'error', message: error.message });
			redirect(303, '/signup?demo=1');
		}
		console.error('[demo] failed', error);
		setFlash(cookies, {
			type: 'error',
			message: 'Could not open the demo just now. Please try again.'
		});
		redirect(303, '/');
	}
};
