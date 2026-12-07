import { error } from '@sveltejs/kit';
import { expenseDeleteSchema, expenseUpdateSchema } from '#lib/domain/schemas';
import { failure, flashAndRedirect, parseAction, parseValues, readForm } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import { deleteExpense, updateExpense } from '#lib/server/services/expenses';
import { getTripWorkspace } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	const workspace = await getTripWorkspace(getStore(), params.tripId, user);
	const expense = workspace.expenses.find((entry) => entry.id === params.expenseId);
	if (!expense) error(404, 'That expense no longer exists.');
	return { workspace, expense };
};

export const actions: Actions = {
	update: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const { data } = await parseAction(expenseUpdateSchema, request);
			await updateExpense(getStore(), user, params.tripId, {
				id: data.id,
				version: data.version,
				title: data.title,
				amount: data.amount,
				category: data.category as never,
				expenseDate: data.expenseDate,
				payerId: data.payerId,
				splitType: data.splitType,
				isFixed: data.isFixed,
				notes: data.notes ?? null,
				participantIds: data.participantIds,
				exactShares: data.exactShares
			});
			flashAndRedirect(cookies, `/app/${params.tripId}/expenses`, `Updated “${data.title}”.`);
		} catch (error) {
			return failure(error);
		}
	},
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
