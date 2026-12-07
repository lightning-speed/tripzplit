import { computeLedger, countRawDebtEdges, DataIntegrityError } from './balances';
import { addDays, compareDateOnly, daysBetweenInclusive, isValidDateOnly } from './dates';
import { simplifyDebts, validateSettlement } from './settlement';
import {
	CATEGORIES,
	type Category,
	type CategoryTotal,
	type DayTotal,
	type Expense,
	type Member,
	type MemberTotals,
	type SettlementSnapshot,
	type Trip,
	type TripAnalysis
} from './types';

export interface AnalysisOptions {
	/** Use the immutable settlement snapshot when the trip is closed. Default true. */
	useSnapshot?: boolean;
	/** Injectable clock for deterministic tests. */
	now?: () => Date;
}

export function buildAnalysis(
	trip: Trip,
	members: readonly Member[],
	expenses: readonly Expense[],
	options: AnalysisOptions = {}
): TripAnalysis {
	const now = options.now ?? (() => new Date());
	const memberIds = members.map((member) => member.id);
	const ledger = computeLedger(expenses, memberIds);

	const perMember: MemberTotals[] = members.map((member) => ({
		memberId: member.id,
		paid: ledger.paid[member.id] ?? 0,
		consumed: ledger.consumed[member.id] ?? 0,
		net: ledger.balances[member.id] ?? 0
	}));

	const total = expenses.reduce((acc, expense) => acc + expense.amount, 0);
	const consumedTotal = perMember.reduce((acc, member) => acc + member.consumed, 0);
	if (consumedTotal !== total) {
		throw new DataIntegrityError(
			`Consumed total ${consumedTotal} does not match trip total ${total}`
		);
	}

	const categoryMap = new Map<Category, number>(CATEGORIES.map((category) => [category, 0]));
	for (const expense of expenses) {
		categoryMap.set(expense.category, (categoryMap.get(expense.category) ?? 0) + expense.amount);
	}
	const categories: CategoryTotal[] = CATEGORIES.map((category) => ({
		category,
		amount: categoryMap.get(category) ?? 0
	}));

	const days = buildDayTrend(trip, expenses);
	const rawDebtEdges = countRawDebtEdges(expenses);
	const computedTransfers = simplifyDebts(ledger.balances);
	const computedSnapshot: SettlementSnapshot = {
		version: 1,
		computedAt: now().toISOString(),
		expenseCount: expenses.length,
		tripVersion: trip.version,
		total,
		balances: { ...ledger.balances },
		transfers: computedTransfers,
		rawDebtEdges
	};

	const useSnapshot =
		(options.useSnapshot ?? true) && trip.status === 'closed' && !!trip.settlement;
	if (useSnapshot && trip.settlement) {
		const snapshot = sanitizeSnapshot(trip.settlement, ledger.balances);
		if (snapshot) {
			return {
				total,
				perMember,
				categories,
				days,
				rawDebtEdges,
				settlement: snapshot,
				settlementSource: 'snapshot'
			};
		}
	}

	return {
		total,
		perMember,
		categories,
		days,
		rawDebtEdges,
		settlement: computedSnapshot,
		settlementSource: 'computed'
	};
}

/**
 * A snapshot is trusted only if it is structurally valid and settles the
 * current balances. A corrupted snapshot must never make the UI lie; we fall
 * back to the deterministic computation instead.
 */
export function sanitizeSnapshot(
	value: SettlementSnapshot,
	currentBalances: Readonly<Record<string, number>>
): SettlementSnapshot | null {
	try {
		if (value.version !== 1) return null;
		if (typeof value.total !== 'number' || !Number.isSafeInteger(value.total)) return null;
		if (!value.balances || typeof value.balances !== 'object') return null;
		if (!Array.isArray(value.transfers)) return null;
		if (!Number.isSafeInteger(value.rawDebtEdges)) return null;
		if (typeof value.computedAt !== 'string') return null;
		if (typeof value.expenseCount !== 'number') return null;
		if (typeof value.tripVersion !== 'number') return null;

		for (const [id, amount] of Object.entries(value.balances)) {
			if (!id || !Number.isSafeInteger(amount)) return null;
			if (currentBalances[id] !== amount) return null;
		}
		for (const [id, amount] of Object.entries(currentBalances)) {
			if (value.balances[id] !== amount) return null;
		}
		validateSettlement(value.balances, value.transfers);
		return value;
	} catch {
		return null;
	}
}

export function buildDayTrend(trip: Trip, expenses: readonly Expense[]): DayTotal[] {
	if (!isValidDateOnly(trip.startDate) || !isValidDateOnly(trip.endDate)) {
		throw new DataIntegrityError('Trip has invalid dates');
	}
	let start = trip.startDate;
	let end = trip.endDate;
	for (const expense of expenses) {
		if (!isValidDateOnly(expense.expenseDate)) {
			throw new DataIntegrityError(`Expense ${expense.id} has an invalid date`);
		}
		if (compareDateOnly(expense.expenseDate, start) < 0) start = expense.expenseDate;
		if (compareDateOnly(expense.expenseDate, end) > 0) end = expense.expenseDate;
	}
	const totals = new Map<string, number>();
	for (const date of daysBetweenInclusive(start, end)) totals.set(date, 0);
	for (const expense of expenses) {
		totals.set(expense.expenseDate, (totals.get(expense.expenseDate) ?? 0) + expense.amount);
	}
	return [...totals.entries()].map(([date, amount]) => ({ date, amount }));
}

export function createSnapshot(
	trip: Trip,
	analysis: TripAnalysis,
	computedAt = new Date().toISOString()
): SettlementSnapshot {
	return {
		version: 1,
		computedAt,
		expenseCount: analysis.settlement.expenseCount,
		tripVersion: trip.version,
		total: analysis.total,
		balances: { ...analysis.settlement.balances },
		transfers: analysis.settlement.transfers.map((transfer) => ({ ...transfer })),
		rawDebtEdges: analysis.rawDebtEdges
	};
}

/** Days with expenses only, for compact display. */
export function nonZeroDays(days: readonly DayTotal[]): DayTotal[] {
	return days.filter((day) => day.amount > 0);
}

/** All six categories, nonzero first, for a donut and legend. */
export function categoriesBySize(categories: readonly CategoryTotal[]): CategoryTotal[] {
	return [...categories].sort(
		(a, b) => b.amount - a.amount || a.category.localeCompare(b.category)
	);
}

export function averagePerMember(total: number, memberCount: number): number {
	if (memberCount <= 0) return 0;
	return Math.round(total / memberCount);
}

export function tripDurationDays(start: string, end: string): number {
	return daysBetweenInclusive(start, end).length;
}

export function nextTripDay(date: string): string {
	return addDays(date, 1);
}
