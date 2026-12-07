import { expenseDeleteSchema } from '#lib/domain/schemas';
import { failure, flashAndRedirect, parseValues, readForm } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import { deleteExpense } from '#lib/server/services/expenses';
import { getTripWorkspace } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	return { workspace: await getTripWorkspace(getStore(), params.tripId, user) };
};

export const actions: Actions = {
	remove: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(expenseDeleteSchema, values);
			await deleteExpense(getStore(), user, params.tripId, {
				id: data.id,
				version: data.version
			});
			flashAndRedirect(cookies, `/app/${params.tripId}/expenses`, 'Expense deleted.');
		} catch (error) {
			return failure(error);
		}
	}
};
