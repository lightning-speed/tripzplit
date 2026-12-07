import QRCode from 'qrcode';
import { upiUri } from '#lib/ui/upi';
import { getTripAnalysis } from '#lib/server/services/analysis';
import { requireUserForPage } from '#lib/server/guards';
import { getStore } from '#lib/server/store';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const user = requireUserForPage(locals, url);
	const bundle = await getTripAnalysis(getStore(), params.tripId, user);
	const qrCodes: Record<string, string> = {};
	const upiLinks: Record<string, string> = {};

	await Promise.all(
		bundle.analysis.settlement.transfers.map(async (transfer) => {
			const payee = bundle.members.find((member) => member.id === transfer.to);
			const uri = upiUri({
				payeeVpa: payee?.upiId ?? null,
				payeeName: payee?.displayName ?? 'Traveller',
				amountMinor: transfer.amount,
				currency: bundle.trip.baseCurrency,
				note: bundle.trip.name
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

	return { bundle, qrCodes, upiLinks };
};
