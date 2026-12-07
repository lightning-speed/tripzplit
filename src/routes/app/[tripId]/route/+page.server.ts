import {
	modeUpdateSchema,
	stopCreateSchema,
	stopDeleteSchema,
	stopMoveSchema,
	stopUpdateSchema
} from '#lib/domain/schemas';
import { failure, flashAndRedirect, parseAction, parseValues, readForm } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import {
	addStop,
	deleteStop,
	moveStop,
	setTravelMode,
	updateStop
} from '#lib/server/services/stops';
import { getTripWorkspace } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	return { workspace: await getTripWorkspace(getStore(), params.tripId, user) };
};

export const actions: Actions = {
	add: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const { data } = await parseAction(stopCreateSchema, request);
			await addStop(getStore(), user, params.tripId, {
				name: data.name,
				afterStopId: data.afterStopId,
				arriveAt: data.arriveAt ?? null,
				departAt: data.departAt ?? null,
				stayMinutes: data.stayMinutes ?? null,
				notes: data.notes ?? null,
				modeToNext: (data.modeToNext as never) ?? null
			});
			flashAndRedirect(
				cookies,
				`/app/${params.tripId}/route`,
				`Added “${data.name}” to the route.`
			);
		} catch (error) {
			return failure(error);
		}
	},
	update: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const { data } = await parseAction(stopUpdateSchema, request);
			await updateStop(getStore(), user, params.tripId, {
				id: data.id,
				version: data.version,
				name: data.name,
				arriveAt: data.arriveAt ?? null,
				departAt: data.departAt ?? null,
				stayMinutes: data.stayMinutes ?? null,
				notes: data.notes ?? null,
				modeToNext: (data.modeToNext as never) ?? null
			});
			flashAndRedirect(cookies, `/app/${params.tripId}/route`, 'Stop updated.');
		} catch (error) {
			return failure(error);
		}
	},
	move: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(stopMoveSchema, values);
			await moveStop(getStore(), user, params.tripId, {
				id: data.id,
				version: data.version,
				direction: data.direction
			});
			flashAndRedirect(cookies, `/app/${params.tripId}/route`, 'Route order updated.');
		} catch (error) {
			return failure(error);
		}
	},
	mode: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(modeUpdateSchema, values);
			await setTravelMode(getStore(), user, params.tripId, {
				id: data.id,
				version: data.version,
				modeToNext: data.modeToNext as never
			});
			flashAndRedirect(cookies, `/app/${params.tripId}/route`, 'Travel mode updated.');
		} catch (error) {
			return failure(error);
		}
	},
	remove: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(stopDeleteSchema, values);
			await deleteStop(getStore(), user, params.tripId, {
				id: data.id,
				version: data.version
			});
			flashAndRedirect(cookies, `/app/${params.tripId}/route`, 'Stop removed from the route.');
		} catch (error) {
			return failure(error);
		}
	}
};
