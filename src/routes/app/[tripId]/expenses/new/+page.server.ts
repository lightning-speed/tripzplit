import { todayInTimeZone } from '#lib/domain/dates';
import { expenseCreateSchema } from '#lib/domain/schemas';
import { failure, flashAndRedirect, parseAction } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import { createExpense } from '#lib/server/services/expenses';
import { getTripWorkspace } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	const workspace = await getTripWorkspace(getStore(), params.tripId, user);
	return {
		workspace,
		today: todayInTimeZone(workspace.trip.timezone),
		requestId: crypto.randomUUID()
	};
};

export const actions: Actions = {
	default: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const { data } = await parseAction(expenseCreateSchema, request);
			await createExpense(getStore(), user, params.tripId, {
				title: data.title,
				amount: data.amount,
				category: data.category as never,
				expenseDate: data.expenseDate,
				payerId: data.payerId,
				splitType: data.splitType,
				isFixed: data.isFixed,
				notes: data.notes ?? null,
				participantIds: data.participantIds,
				exactShares: data.exactShares,
				clientRequestId: data.clientRequestId
			});
			flashAndRedirect(cookies, `/app/${params.tripId}/expenses`, `Added “${data.title}”.`);
		} catch (error) {
			return failure(error);
		}
	}
};
