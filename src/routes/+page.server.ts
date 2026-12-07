import { isAppwriteConfigured } from '#lib/server/config';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	return {
		user: locals.user,
		configured: isAppwriteConfigured()
	};
};
