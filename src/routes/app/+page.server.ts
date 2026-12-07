import { ensureProfile } from '#lib/server/services/profiles';
import { listTripsForUser } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import { requireUserForPage } from '#lib/server/guards';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUserForPage(locals, url);
	const store = getStore();
	const [trips, profile] = await Promise.all([
		listTripsForUser(store, user),
		ensureProfile(store, user)
	]);
	return {
		trips,
		profile,
		firstName: (profile.displayName || user.name || 'there').split(/\s+/)[0]
	};
};
