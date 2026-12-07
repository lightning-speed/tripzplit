import {
	memberLeaveSchema,
	memberNameSchema,
	memberRoleSchema,
	memberUndoLeaveSchema,
	memberUpiSchema,
	regenerateCodeSchema
} from '#lib/domain/schemas';
import { failure, flashAndRedirect, parseValues, readForm } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import {
	addMemberByAdmin,
	markMemberLeft,
	undoMemberLeave,
	updateMemberName,
	updateMemberRole,
	updateMemberUpi
} from '#lib/server/services/members';
import { getTripWorkspace, regenerateJoinCode } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	return { workspace: await getTripWorkspace(getStore(), params.tripId, user) };
};

export const actions: Actions = {
	updateName: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(memberNameSchema, values);
			await updateMemberName(getStore(), user, params.tripId, data);
			flashAndRedirect(cookies, `/app/${params.tripId}/members`, 'Display name updated.');
		} catch (error) {
			return failure(error);
		}
	},
	updateUpi: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(memberUpiSchema, values);
			await updateMemberUpi(getStore(), user, params.tripId, data);
			flashAndRedirect(cookies, `/app/${params.tripId}/members`, 'UPI ID updated.');
		} catch (error) {
			return failure(error);
		}
	},
	updateRole: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(memberRoleSchema, values);
			await updateMemberRole(getStore(), user, params.tripId, data);
			flashAndRedirect(cookies, `/app/${params.tripId}/members`, 'Member role updated.');
		} catch (error) {
			return failure(error);
		}
	},
	markLeft: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(memberLeaveSchema, values);
			await markMemberLeft(getStore(), user, params.tripId, data);
			flashAndRedirect(cookies, `/app/${params.tripId}/members`, 'Member marked as left.');
		} catch (error) {
			return failure(error);
		}
	},
	undoLeave: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(memberUndoLeaveSchema, values);
			await undoMemberLeave(getStore(), user, params.tripId, data);
			flashAndRedirect(cookies, `/app/${params.tripId}/members`, 'Member reactivated on trip.');
		} catch (error) {
			return failure(error);
		}
	},
	addMember: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const displayName = typeof values.displayName === 'string' ? values.displayName : '';
			const upiId = typeof values.upiId === 'string' ? values.upiId : null;
			await addMemberByAdmin(getStore(), user, params.tripId, { displayName, upiId });
			flashAndRedirect(cookies, `/app/${params.tripId}/members`, 'New member added to trip.');
		} catch (error) {
			return failure(error);
		}
	},
	regenerateCode: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const { data } = parseValues(regenerateCodeSchema, values);
			await regenerateJoinCode(getStore(), user, params.tripId, data.version);
			flashAndRedirect(cookies, `/app/${params.tripId}/members`, 'Invite code regenerated.');
		} catch (error) {
			return failure(error);
		}
	}
};
