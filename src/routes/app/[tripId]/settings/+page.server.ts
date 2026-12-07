import {
	closeTripSchema,
	regenerateCodeSchema,
	reopenTripSchema,
	tripSettingsSchema
} from '#lib/domain/schemas';
import { failure, flashAndRedirect, parseAction, parseValues, readForm } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import {
	closeTrip,
	getTripWorkspace,
	regenerateJoinCode,
	reopenTrip,
	updateTripSettings
} from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	return { workspace: await getTripWorkspace(getStore(), params.tripId, user) };
};

export const actions: Actions = {
	update: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const { data } = await parseAction(tripSettingsSchema, request);
			await updateTripSettings(getStore(), user, params.tripId, data);
			flashAndRedirect(cookies, `/app/${params.tripId}/settings`, 'Trip settings updated.');
		} catch (error) {
			return failure(error);
		}
	},
	close: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(closeTripSchema, values);
			await closeTrip(getStore(), user, params.tripId, data.version);
			flashAndRedirect(
				cookies,
				`/app/${params.tripId}`,
				'Trip closed and settlement snapshot saved.'
			);
		} catch (error) {
			return failure(error);
		}
	},
	reopen: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(reopenTripSchema, values);
			await reopenTrip(getStore(), user, params.tripId, data.version);
			flashAndRedirect(cookies, `/app/${params.tripId}/settings`, 'Trip reopened for changes.');
		} catch (error) {
			return failure(error);
		}
	},
	regenerateCode: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(regenerateCodeSchema, values);
			await regenerateJoinCode(getStore(), user, params.tripId, data.version);
			flashAndRedirect(cookies, `/app/${params.tripId}/settings`, 'Invite code regenerated.');
		} catch (error) {
			return failure(error);
		}
	}
};
