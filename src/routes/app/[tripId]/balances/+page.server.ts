import QRCode from 'qrcode';
import { todayInTimeZone } from '#lib/domain/dates';
import { minorToInput } from '#lib/domain/money';
import { failure, FormError, flashAndRedirect, readForm } from '#lib/server/form';
import { requireUserForPage } from '#lib/server/guards';
import { newRowId } from '#lib/server/ids';
import { createExpense } from '#lib/server/services/expenses';
import { closeTrip, getTripWorkspace } from '#lib/server/services/trips';
import { getStore } from '#lib/server/store';
import { upiUri } from '#lib/ui/upi';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	const workspace = await getTripWorkspace(getStore(), params.tripId, user);
	const qrCodes: Record<string, string> = {};
	const upiLinks: Record<string, string> = {};

	await Promise.all(
		workspace.analysis.settlement.transfers.map(async (transfer) => {
			const payee = workspace.members.find((member) => member.id === transfer.to);
			const uri = upiUri({
				payeeVpa: payee?.upiId ?? null,
				payeeName: payee?.displayName ?? 'Traveller',
				amountMinor: transfer.amount,
				currency: workspace.trip.baseCurrency,
				note: workspace.trip.name
			});
			if (!uri) return;
			const key = `${transfer.from}:${transfer.to}`;
			upiLinks[key] = uri;
			qrCodes[key] = await QRCode.toString(uri, {
				type: 'svg',
				margin: 1,
				width: 176,
				color: { dark: '#241f3d', light: '#ffffff' }
			});
		})
	);

	return { workspace, qrCodes, upiLinks };
};

export const actions: Actions = {
	settlePayment: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const payeeId = typeof values.payeeId === 'string' ? values.payeeId : '';
			const amountMinor = Number(values.amountMinor);
			if (!payeeId || !amountMinor || amountMinor <= 0) {
				throw new FormError('Invalid payment details.', {}, values);
			}
			const workspace = await getTripWorkspace(getStore(), params.tripId, user);
			const payee = workspace.members.find((m) => m.id === payeeId);
			if (!payee) throw new FormError('Payee not found.', {}, values);

			const amountStr = minorToInput(amountMinor, workspace.trip.baseCurrency);
			const today = todayInTimeZone(workspace.trip.timezone);

			await createExpense(getStore(), user, params.tripId, {
				title: `Settlement to ${payee.displayName}`,
				amount: amountStr,
				category: 'other',
				expenseDate: today,
				payerId: workspace.member.id,
				splitType: 'exact',
				isFixed: false,
				notes: 'Settlement payment marked as paid',
				participantIds: [payeeId],
				exactShares: { [payeeId]: amountStr },
				clientRequestId: newRowId('exreq')
			});

			flashAndRedirect(
				cookies,
				`/app/${params.tripId}/balances`,
				`Payment to ${payee.displayName} marked as paid!`
			);
		} catch (error) {
			return failure(error);
		}
	},
	closeTrip: async ({ request, locals, params, url, cookies }) => {
		const user = requireUserForPage(locals, url);
		try {
			const values = await readForm(request);
			const version = Number(values.version);
			await closeTrip(getStore(), user, params.tripId, version);
			flashAndRedirect(
				cookies,
				`/app/${params.tripId}/balances`,
				'Trip ended and settlement locked.'
			);
		} catch (error) {
			return failure(error);
		}
	}
};
