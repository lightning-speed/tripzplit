import { formatMinor, minorToInput } from '#lib/domain/money';
import type { Member, SettlementTransfer, Trip } from '#lib/domain/types';

/**
 * UPI payment links are a convenience only: the app never initiates or
 * confirms a payment. UPI is INR-only, so other currencies return null.
 */
export function upiUri(input: {
	payeeVpa: string | null;
	payeeName: string;
	amountMinor: number;
	currency: string;
	note?: string;
}): string | null {
	if (!input.payeeVpa || input.currency !== 'INR') return null;
	const params = new URLSearchParams({
		pa: input.payeeVpa,
		pn: input.payeeName,
		am: minorToInput(input.amountMinor, 'INR'),
		cu: 'INR'
	});
	if (input.note) params.set('tn', input.note.slice(0, 50));
	return `upi://pay?${params.toString()}`;
}

export function settlementText(input: {
	trip: Trip;
	members: readonly Member[];
	transfers: readonly SettlementTransfer[];
	total: number;
	rawDebtEdges: number;
}): string {
	const name = (id: string) =>
		input.members.find((member) => member.id === id)?.displayName ?? 'Someone';
	const lines = input.transfers.map(
		(transfer) =>
			`• ${name(transfer.from)} pays ${name(transfer.to)} ${formatMinor(
				transfer.amount,
				input.trip.baseCurrency
			)}`
	);
	const reduction =
		input.rawDebtEdges > input.transfers.length
			? `${input.rawDebtEdges} raw debts simplified into ${input.transfers.length} payment${
					input.transfers.length === 1 ? '' : 's'
				}.`
			: `${input.transfers.length} payment${input.transfers.length === 1 ? '' : 's'} to settle.`;
	return [
		`${input.trip.name} — settlement`,
		`Total: ${formatMinor(input.total, input.trip.baseCurrency)}`,
		reduction,
		'',
		...(lines.length > 0 ? lines : ['Everyone is even. 🎉']),
		'',
		'Settled with tripzplit.'
	].join('\n');
}

export function whatsappUrl(text: string): string {
	return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function shareLink(origin: string, joinCode: string): string {
	return `${origin}/join/${joinCode}`;
}
