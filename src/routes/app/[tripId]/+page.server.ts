import { daysBetweenInclusive } from '#lib/domain/dates';
import { getTripWorkspace } from '#lib/server/services/trips';
import { requireUserForPage } from '#lib/server/guards';
import { getStore } from '#lib/server/store';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	const workspace = await getTripWorkspace(getStore(), params.tripId, user);
	return {
		workspace,
		dayCount: daysBetweenInclusive(workspace.trip.startDate, workspace.trip.endDate).length
	};
};
