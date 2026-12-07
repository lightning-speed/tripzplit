import { SUPPORTED_CURRENCIES } from '#lib/domain/money';
import { profileSchema } from '#lib/domain/schemas';
import { updateAccountName } from '#lib/server/auth';
import { failure, flashAndRedirect, parseAction } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import { updateSessionUserName } from '#lib/server/session';
import { ensureProfile, updateProfile } from '#lib/server/services/profiles';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUserForPage(locals, url);
	const profile = await ensureProfile(getStore(), user);
	return {
		profile,
		currencies: SUPPORTED_CURRENCIES,
		user
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const parsed = await parseAction(profileSchema, request);
			const profile = await updateProfile(getStore(), user, {
				displayName: parsed.data.displayName,
				defaultCurrency: parsed.data.defaultCurrency ?? null,
				upiId: parsed.data.upiId ?? null
			});
			await updateAccountName(user.id, profile.displayName);
			updateSessionUserName(cookies, profile.displayName);
			flashAndRedirect(cookies, '/app/settings', 'Profile saved.');
		} catch (error) {
			return failure(error);
		}
	}
};
