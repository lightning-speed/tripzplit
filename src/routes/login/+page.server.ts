import { isRedirect, redirect } from '@sveltejs/kit';
import { loginSchema } from '#lib/domain/schemas';
import { signInWithEmail, startGuestSession } from '#lib/server/auth';
import { AppError } from '#lib/server/errors';
import { failure, parseAction, textValue, type ActionValues } from '#lib/server/form';
import { safeNext } from '#lib/server/guards';
import { setFlash } from '#lib/server/flash';
import { checkRateLimit } from '#lib/server/rate-limit';
import { setSessionCookies } from '#lib/server/session';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'));
	if (locals.user) redirect(303, next);
	return {
		next,
		demoHint: url.searchParams.has('demo'),
		configured: Boolean(locals.config)
	};
};

function address(getClientAddress: () => string): string {
	try {
		return getClientAddress();
	} catch {
		return 'unknown';
	}
}

export const actions: Actions = {
	login: async ({ request, cookies, getClientAddress }) => {
		let values: ActionValues = {};
		try {
			const parsed = await parseAction(loginSchema, request);
			values = parsed.values;
			const { email, password } = parsed.data;
			const next = safeNext(parsed.data.next);
			checkRateLimit(`login:${address(getClientAddress)}:${email}`, 8, 5 * 60_000);
			const session = await signInWithEmail(email, password);
			setSessionCookies(cookies, session);
			setFlash(cookies, {
				type: 'success',
				message: `Welcome back${session.user.name ? `, ${session.user.name.split(/\s+/)[0]}` : ''}.`
			});
			redirect(303, next);
		} catch (error) {
			if (isRedirect(error)) throw error;
			if (error instanceof AppError && error.status === 429) {
				return failure(error, {
					email: textValue(values.email),
					next: textValue(values.next)
				});
			}
			return failure(error, { email: textValue(values.email), next: textValue(values.next) });
		}
	},

	guest: async ({ cookies, url, locals: _locals }) => {
		try {
			const session = await startGuestSession();
			setSessionCookies(cookies, session);
			setFlash(cookies, {
				type: 'success',
				message: 'You are browsing as a guest. Your trips live on this browser session.'
			});
			redirect(303, safeNext(url.searchParams.get('next')));
		} catch (error) {
			if (isRedirect(error)) throw error;
			return failure(error);
		}
	}
};
