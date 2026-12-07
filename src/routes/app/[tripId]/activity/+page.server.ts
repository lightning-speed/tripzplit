import { getTripWorkspace } from '#lib/server/services/trips';
import { requireUserForPage } from '#lib/server/guards';
import { getStore } from '#lib/server/store';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	return { workspace: await getTripWorkspace(getStore(), params.tripId, user) };
};
