import { addDays, todayInTimeZone } from '#lib/domain/dates';
import { SUPPORTED_CURRENCIES } from '#lib/domain/money';
import { COMMON_TIMEZONES, TIMEZONE_LABELS } from '#lib/domain/options';
import { createTripSchema } from '#lib/domain/schemas';
import { TRIP_COVERS, TRIP_COVER_LABELS } from '#lib/domain/types';
import { failure, flashAndRedirect, parseAction, type ActionValues } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import { ensureProfile } from '#lib/server/services/profiles';
import { createTrip } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUserForPage(locals, url);
	const profile = await ensureProfile(getStore(), user);
	const today = todayInTimeZone('Asia/Kolkata');
	return {
		requestId: crypto.randomUUID(),
		defaults: {
			startDate: today,
			endDate: addDays(today, 4),
			baseCurrency: profile.defaultCurrency ?? 'INR',
			timezone: 'Asia/Kolkata'
		},
		currencies: SUPPORTED_CURRENCIES,
		timezones: COMMON_TIMEZONES,
		timezoneLabels: TIMEZONE_LABELS,
		covers: TRIP_COVERS,
		coverLabels: TRIP_COVER_LABELS
	};
};

export const actions: Actions = {
	default: async ({ request, locals, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		let values: ActionValues = {};
		try {
			const parsed = await parseAction(createTripSchema, request);
			values = parsed.values;
			const { trip } = await createTrip(getStore(), user, parsed.data);
			flashAndRedirect(
				cookies,
				`/app/${trip.id}`,
				'Trip created. Invite the group when you are ready.'
			);
		} catch (error) {
			if (values.name === undefined) return failure(error, values);
			return failure(error, values);
		}
	}
};
