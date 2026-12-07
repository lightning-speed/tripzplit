import { assertBalancesSumToZero } from './balances';
import type { SettlementTransfer } from './types';

/**
 * Debt simplification: repeatedly match the largest remaining creditor with
 * the largest remaining debtor. This produces at most n-1 transactions,
 * removes circular debts automatically (they net to zero first), and is fully
 * deterministic because ties are broken by member id.
 *
 * Finding the true minimum number of transactions is NP-hard in general; this
 * greedy method is the standard, practical choice for group-trip sizes.
 */
export function simplifyDebts(balances: Readonly<Record<string, number>>): SettlementTransfer[] {
	for (const [id, value] of Object.entries(balances)) {
		if (!id) throw new Error('Invalid member id in balances');
		if (!Number.isSafeInteger(value)) {
			throw new Error(`Balance for ${id} must be an integer in minor units`);
		}
	}
	assertBalancesSumToZero(balances);

	const creditors = Object.entries(balances)
		.filter(([, value]) => value > 0)
		.map(([id, value]) => ({ id, amount: value }));
	const debtors = Object.entries(balances)
		.filter(([, value]) => value < 0)
		.map(([id, value]) => ({ id, amount: -value }));

	const compare = (a: { id: string; amount: number }, b: { id: string; amount: number }): number =>
		b.amount - a.amount || a.id.localeCompare(b.id);

	const transfers: SettlementTransfer[] = [];
	let guard = 0;
	while (creditors.length > 0 && debtors.length > 0) {
		if (++guard > 10_000) throw new Error('Settlement did not converge');
		creditors.sort(compare);
		debtors.sort(compare);
		const creditor = creditors[0];
		const debtor = debtors[0];
		const amount = Math.min(creditor.amount, debtor.amount);
		if (amount > 0) {
			transfers.push({ from: debtor.id, to: creditor.id, amount });
		}
		creditor.amount -= amount;
		debtor.amount -= amount;
		if (creditor.amount === 0) creditors.shift();
		if (debtor.amount === 0) debtors.shift();
	}

	// Defensive: the transfers must settle every balance exactly.
	validateSettlement(balances, transfers);
	return transfers;
}

export function validateSettlement(
	balances: Readonly<Record<string, number>>,
	transfers: readonly SettlementTransfer[]
): void {
	const working = new Map<string, number>();
	for (const [id, value] of Object.entries(balances)) {
		if (!Number.isSafeInteger(value)) throw new Error('Invalid balance');
		working.set(id, value);
	}
	for (const transfer of transfers) {
		if (!Number.isSafeInteger(transfer.amount) || transfer.amount <= 0) {
			throw new Error('Transfer amount must be a positive integer');
		}
		if (transfer.from === transfer.to) throw new Error('Self-transfer is not allowed');
		if (!working.has(transfer.from)) throw new Error(`Unknown debtor ${transfer.from}`);
		if (!working.has(transfer.to)) throw new Error(`Unknown creditor ${transfer.to}`);
		// A debtor paying reduces their negative balance toward zero; a creditor
		// receiving reduces their positive balance toward zero.
		working.set(transfer.from, working.get(transfer.from)! + transfer.amount);
		working.set(transfer.to, working.get(transfer.to)! - transfer.amount);
	}
	for (const [id, value] of working) {
		if (value !== 0) throw new Error(`Balance for ${id} is still ${value} after settlement`);
	}
}

export function totalOwed(balances: Readonly<Record<string, number>>): number {
	let total = 0;
	for (const value of Object.values(balances)) {
		if (value < 0) total += -value;
	}
	return total;
}

export function totalToReceive(balances: Readonly<Record<string, number>>): number {
	let total = 0;
	for (const value of Object.values(balances)) {
		if (value > 0) total += value;
	}
	return total;
}

export function membersWhoOwe(balances: Readonly<Record<string, number>>): string[] {
	return Object.entries(balances)
		.filter(([, value]) => value < 0)
		.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
		.map(([id]) => id);
}

export function membersWhoAreOwed(balances: Readonly<Record<string, number>>): string[] {
	return Object.entries(balances)
		.filter(([, value]) => value > 0)
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.map(([id]) => id);
}
