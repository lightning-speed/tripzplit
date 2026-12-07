import { isRedirect, redirect } from '@sveltejs/kit';
import { joinTripSchema } from '#lib/domain/schemas';
import { startGuestSession } from '#lib/server/auth';
import { failure, parseValues, readForm, type ActionValues } from '#lib/server/form';
import { checkRateLimit } from '#lib/server/rate-limit';
import { setSessionCookies } from '#lib/server/session';
import { setFlash } from '#lib/server/flash';
import { displayNameFor, randomGuestName } from '#lib/server/services/common';
import { joinTrip, previewJoinCode } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const store = getStore();
	const code = params.code.toUpperCase().slice(0, 8);
	const preview = await previewJoinCode(store, code).catch(() => null);
	if (preview && locals.user) {
		const member = await store.members.findByTripUser(preview.trip.id, locals.user.id);
		if (member) redirect(303, `/app/${preview.trip.id}`);
	}
	return {
		code,
		preview,
		signedIn: Boolean(locals.user),
		userName: locals.user?.name ?? '',
		isGuest: locals.user?.isGuest ?? false
	};
};

function clientKey(getClientAddress: () => string): string {
	try {
		return getClientAddress();
	} catch {
		return 'unknown';
	}
}

async function runJoin(input: {
	request: Request;
	locals: App.Locals;
	cookies: Parameters<typeof setSessionCookies>[0];
	code: string;
	getClientAddress: () => string;
	guest: boolean;
}) {
	let values: ActionValues = {};
	try {
		values = await readForm(input.request);
		checkRateLimit(`join:${clientKey(input.getClientAddress)}:${input.code}`, 12, 10 * 60_000);
		let user = input.locals.user;
		if (!user) {
			if (!input.guest) {
				redirect(303, `/login?next=${encodeURIComponent(`/join/${input.code}`)}`);
			}
			const session = await startGuestSession();
			setSessionCookies(input.cookies, session);
			user = session.user;
		}
		const fallback = input.guest && !user.name ? randomGuestName() : displayNameFor(user);
		const rawName = values.displayName;
		const displayName =
			(typeof rawName === 'string' && rawName.trim()) || fallback.trim() || randomGuestName();
		const parsed = parseValues(joinTripSchema, { displayName, code: input.code });
		const { trip, member } = await joinTrip(getStore(), user, {
			code: parsed.data.code ?? input.code,
			displayName: parsed.data.displayName
		});
		setFlash(input.cookies, {
			type: 'success',
			message: `You joined ${trip.name} as ${member.displayName}.`
		});
		redirect(303, `/app/${trip.id}`);
	} catch (error) {
		if (isRedirect(error)) throw error;
		return failure(error, values);
	}
}

export const actions: Actions = {
	join: ({ request, locals, cookies, params, getClientAddress }) =>
		runJoin({
			request,
			locals,
			cookies,
			code: params.code.toUpperCase(),
			getClientAddress,
			guest: false
		}),
	guest: ({ request, locals, cookies, params, getClientAddress }) =>
		runJoin({
			request,
			locals,
			cookies,
			code: params.code.toUpperCase(),
			getClientAddress,
			guest: true
		})
};
