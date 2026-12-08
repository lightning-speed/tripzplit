import QRCode from 'qrcode';
import type { Member, SettlementTransfer, Trip } from '#lib/domain/types';
import { upiUri } from '#lib/ui/upi';

export interface SettlementLinks {
	qrCodes: Record<string, string>;
	upiLinks: Record<string, string>;
}

/** Build UPI links and QR SVGs for settlement transfers (INR only). */
export async function buildSettlementLinks(
	trip: Pick<Trip, 'baseCurrency' | 'name'>,
	members: readonly Pick<Member, 'id' | 'displayName' | 'upiId'>[],
	transfers: readonly SettlementTransfer[]
): Promise<SettlementLinks> {
	const qrCodes: Record<string, string> = {};
	const upiLinks: Record<string, string> = {};

	await Promise.all(
		transfers.map(async (transfer) => {
			const payee = members.find((member) => member.id === transfer.to);
			const uri = upiUri({
				payeeVpa: payee?.upiId ?? null,
				payeeName: payee?.displayName ?? 'Traveller',
				amountMinor: transfer.amount,
				currency: trip.baseCurrency,
				note: trip.name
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

	return { qrCodes, upiLinks };
}
