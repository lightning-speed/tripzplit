import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: locals.user,
		flash: locals.flash,
		appName: locals.config.appName,
		appUrl: locals.config.appUrl
	};
};
