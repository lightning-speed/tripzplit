import { isRedirect, redirect } from '@sveltejs/kit';
import { signupSchema } from '#lib/domain/schemas';
import { signUpWithEmail, startGuestSession } from '#lib/server/auth';
import { failure, parseAction, textValue, type ActionValues } from '#lib/server/form';
import { safeNext } from '#lib/server/guards';
import { setFlash } from '#lib/server/flash';
import { checkRateLimit } from '#lib/server/rate-limit';
import { setSessionCookies } from '#lib/server/session';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'), '/app/new');
	if (locals.user) redirect(303, next);
	return { next, demoHint: url.searchParams.has('demo') };
};

export const actions: Actions = {
	signup: async ({ request, cookies, getClientAddress }) => {
		let values: ActionValues = {};
		try {
			const parsed = await parseAction(signupSchema, request);
			values = parsed.values;
			const next = safeNext(textValue(parsed.values.next), '/app/new');
			let key = 'unknown';
			try {
				key = getClientAddress();
			} catch {
				/* proxied request without an address */
			}
			checkRateLimit(`signup:${key}`, 6, 30 * 60_000);
			const session = await signUpWithEmail(parsed.data);
			setSessionCookies(cookies, session);
			setFlash(cookies, {
				type: 'success',
				message: 'Account created. Welcome to tripzplit.'
			});
			redirect(303, next);
		} catch (error) {
			if (isRedirect(error)) throw error;
			return failure(error, {
				name: textValue(values.name),
				email: textValue(values.email),
				next: textValue(values.next)
			});
		}
	},

	guest: async ({ cookies, url }) => {
		try {
			const session = await startGuestSession();
			setSessionCookies(cookies, session);
			setFlash(cookies, {
				type: 'success',
				message: 'You are browsing as a guest. Your trips live on this browser session.'
			});
			redirect(303, safeNext(url.searchParams.get('next'), '/app/new'));
		} catch (error) {
			if (isRedirect(error)) throw error;
			return failure(error);
		}
	}
};
