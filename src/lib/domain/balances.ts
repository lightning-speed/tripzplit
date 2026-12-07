import type { Expense, ExpenseShare } from './types';

export interface Ledger {
	/** positive = is owed money; negative = owes money */
	balances: Record<string, number>;
	paid: Record<string, number>;
	consumed: Record<string, number>;
}

export class DataIntegrityError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'DataIntegrityError';
	}
}

function assertMinor(value: number, label: string) {
	if (!Number.isSafeInteger(value)) {
		throw new DataIntegrityError(`${label} must be an integer in minor units`);
	}
}

/**
 * Validate an expense snapshot before it is allowed to affect balances.
 * These invariants are also enforced in the service layer on write.
 */
export function validateExpenseShares(expense: Expense): void {
	if (!Number.isSafeInteger(expense.amount) || expense.amount <= 0) {
		throw new DataIntegrityError(`Expense ${expense.id}: amount must be a positive integer`);
	}
	if (expense.shares.length === 0) {
		throw new DataIntegrityError(`Expense ${expense.id}: no participants`);
	}
	const seen = new Set<string>();
	let total = 0;
	for (const share of expense.shares) {
		if (!share.memberId)
			throw new DataIntegrityError(`Expense ${expense.id}: empty participant id`);
		if (seen.has(share.memberId)) {
			throw new DataIntegrityError(
				`Expense ${expense.id}: duplicate participant ${share.memberId}`
			);
		}
		seen.add(share.memberId);
		assertMinor(share.amount, 'share');
		if (share.amount < 0) {
			throw new DataIntegrityError(`Expense ${expense.id}: negative share`);
		}
		total += share.amount;
	}
	if (total !== expense.amount) {
		throw new DataIntegrityError(
			`Expense ${expense.id}: shares sum to ${total}, expected ${expense.amount}`
		);
	}
	if (!seen.has(expense.payerId)) {
		// The payer does not have to consume the expense, but the payer id must
		// still refer to a trip member. The service checks membership separately.
	}
}

/**
 * Net balances: the payer is credited the full amount and debited their own
 * share, so a payer's own share is never treated as owed to themselves.
 */
export function computeLedger(
	expenses: readonly Expense[],
	memberIds: readonly string[] = []
): Ledger {
	const balances: Record<string, number> = {};
	const paid: Record<string, number> = {};
	const consumed: Record<string, number> = {};
	const known = new Set(memberIds);

	for (const id of memberIds) {
		balances[id] = 0;
		paid[id] = 0;
		consumed[id] = 0;
	}

	for (const expense of expenses) {
		validateExpenseShares(expense);
		if (known.size > 0 && !known.has(expense.payerId)) {
			throw new DataIntegrityError(`Expense ${expense.id}: unknown payer ${expense.payerId}`);
		}
		balances[expense.payerId] = (balances[expense.payerId] ?? 0) + expense.amount;
		paid[expense.payerId] = (paid[expense.payerId] ?? 0) + expense.amount;

		for (const share of expense.shares) {
			if (known.size > 0 && !known.has(share.memberId)) {
				throw new DataIntegrityError(
					`Expense ${expense.id}: unknown participant ${share.memberId}`
				);
			}
			balances[share.memberId] = (balances[share.memberId] ?? 0) - share.amount;
			consumed[share.memberId] = (consumed[share.memberId] ?? 0) + share.amount;
		}
	}

	const sum = Object.values(balances).reduce((acc, value) => acc + value, 0);
	if (sum !== 0) {
		throw new DataIntegrityError(`Balances do not sum to zero (got ${sum})`);
	}
	return { balances, paid, consumed };
}

export function computeBalances(
	expenses: readonly Expense[],
	memberIds: readonly string[] = []
): Record<string, number> {
	return computeLedger(expenses, memberIds).balances;
}

export function computePaidConsumed(
	expenses: readonly Expense[],
	memberIds: readonly string[] = []
): { paid: Record<string, number>; consumed: Record<string, number> } {
	const { paid, consumed } = computeLedger(expenses, memberIds);
	return { paid, consumed };
}

export function totalSpend(expenses: readonly Expense[]): number {
	let total = 0;
	for (const expense of expenses) {
		if (!Number.isSafeInteger(expense.amount) || expense.amount <= 0) {
			throw new DataIntegrityError(`Expense ${expense.id}: invalid amount`);
		}
		total += expense.amount;
	}
	return total;
}

/**
 * Number of direct "IOU" edges before simplification: every participant other
 * than the payer, with a non-zero share, is one raw debt. This is the number
 * the settlement screen compares against.
 */
export function countRawDebtEdges(expenses: readonly Expense[]): number {
	let edges = 0;
	for (const expense of expenses) {
		validateExpenseShares(expense);
		for (const share of expense.shares) {
			if (share.memberId !== expense.payerId && share.amount > 0) edges++;
		}
	}
	return edges;
}

export function shareFor(expense: Expense, memberId: string): ExpenseShare | undefined {
	return expense.shares.find((share) => share.memberId === memberId);
}

export function assertBalancesSumToZero(balances: Readonly<Record<string, number>>): void {
	const sum = Object.values(balances).reduce((acc, value) => acc + value, 0);
	if (sum !== 0) throw new DataIntegrityError(`Balances do not sum to zero (got ${sum})`);
}

export function netBalanceLabel(net: number): 'settled' | 'owed' | 'owes' {
	if (net === 0) return 'settled';
	return net > 0 ? 'owed' : 'owes';
}
