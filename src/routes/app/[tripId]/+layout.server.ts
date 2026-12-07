import { loadTripAccess } from '#lib/server/services/common';
import { requireUserForPage } from '#lib/server/guards';
import { getStore } from '#lib/server/store';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	const access = await loadTripAccess(getStore(), params.tripId, user);
	return {
		user,
		trip: access.trip,
		member: access.member,
		members: access.members,
		isAdmin: access.isAdmin
	};
};
