import { describe, expect, it } from 'vitest';
import {
	averagePerMember,
	buildAnalysis,
	buildDayTrend,
	categoriesBySize,
	createSnapshot,
	nonZeroDays,
	sanitizeSnapshot,
	tripDurationDays
} from './analytics';
import { DataIntegrityError } from './balances';
import { EXPENSES, HOTEL, MEMBERS, TRIP } from './test-fixtures';
import type { Expense, SettlementSnapshot, Trip } from './types';

const FIXTURE_NOW = () => new Date('2026-12-06T12:00:00.000Z');

describe('buildAnalysis', () => {
	it('produces the verified Rajasthan analysis', () => {
		const analysis = buildAnalysis(TRIP, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
		expect(analysis.total).toBe(1_260_000);
		expect(analysis.perMember).toEqual([
			{ memberId: 'm-aman', paid: 900_000, consumed: 410_000, net: 490_000 },
			{ memberId: 'm-riya', paid: 240_000, consumed: 410_000, net: -170_000 },
			{ memberId: 'm-karan', paid: 120_000, consumed: 410_000, net: -290_000 },
			{ memberId: 'm-neha', paid: 0, consumed: 30_000, net: -30_000 }
		]);
		expect(analysis.rawDebtEdges).toBe(7);
		expect(analysis.settlementSource).toBe('computed');
		expect(analysis.settlement.total).toBe(1_260_000);
		expect(analysis.settlement.expenseCount).toBe(3);
		expect(analysis.settlement.transfers).toHaveLength(3);
		expect(analysis.settlement.computedAt).toBe('2026-12-06T12:00:00.000Z');
	});

	it('returns all six categories in canonical order', () => {
		const analysis = buildAnalysis(TRIP, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
		expect(analysis.categories).toEqual([
			{ category: 'stay', amount: 900_000 },
			{ category: 'food', amount: 240_000 },
			{ category: 'transport', amount: 120_000 },
			{ category: 'activities', amount: 0 },
			{ category: 'shopping', amount: 0 },
			{ category: 'other', amount: 0 }
		]);
	});

	it('builds a day trend for the whole trip', () => {
		const analysis = buildAnalysis(TRIP, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
		expect(analysis.days).toEqual([
			{ date: '2026-12-01', amount: 900_000 },
			{ date: '2026-12-02', amount: 240_000 },
			{ date: '2026-12-03', amount: 0 },
			{ date: '2026-12-04', amount: 120_000 },
			{ date: '2026-12-05', amount: 0 },
			{ date: '2026-12-06', amount: 0 }
		]);
	});

	it('handles a trip with no expenses', () => {
		const analysis = buildAnalysis(TRIP, MEMBERS, [], { now: FIXTURE_NOW });
		expect(analysis.total).toBe(0);
		expect(analysis.rawDebtEdges).toBe(0);
		expect(analysis.settlement.transfers).toEqual([]);
		for (const member of analysis.perMember) {
			expect(member.net).toBe(0);
			expect(member.paid).toBe(0);
			expect(member.consumed).toBe(0);
		}
		expect(analysis.days).toHaveLength(6);
	});

	it('throws a DataIntegrityError for an invalid expense date', () => {
		const bad: Expense = { ...HOTEL, id: 'e-bad', expenseDate: 'soon' };
		expect(() => buildAnalysis(TRIP, MEMBERS, [bad], { now: FIXTURE_NOW })).toThrow(
			DataIntegrityError
		);
	});

	it('extends the day axis when an expense falls outside the trip dates', () => {
		const outOfRange: Expense = { ...HOTEL, id: 'e-out', expenseDate: '2026-12-09' };
		const days = buildDayTrend(TRIP, [outOfRange]);
		expect(days.at(-1)).toEqual({ date: '2026-12-09', amount: 900_000 });
		expect(days).toHaveLength(9);
	});

	it('rejects an invalid trip date', () => {
		const badTrip: Trip = { ...TRIP, startDate: '2026-02-30' };
		expect(() => buildDayTrend(badTrip, [])).toThrow(DataIntegrityError);
	});
});

describe('closed-trip snapshots', () => {
	const computed = buildAnalysis(TRIP, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
	const snapshot = createSnapshot(TRIP, computed, '2026-12-06T12:30:00.000Z');
	const closedTrip: Trip = {
		...TRIP,
		status: 'closed',
		closedAt: '2026-12-06T12:30:00.000Z',
		settlement: snapshot
	};

	it('creates a snapshot from computed analysis', () => {
		expect(snapshot.version).toBe(1);
		expect(snapshot.total).toBe(1_260_000);
		expect(snapshot.expenseCount).toBe(3);
		expect(snapshot.tripVersion).toBe(TRIP.version);
		expect(snapshot.rawDebtEdges).toBe(7);
		expect(snapshot.transfers).toHaveLength(3);
		expect(snapshot.balances['m-aman']).toBe(490_000);
	});

	it('uses the immutable snapshot for a closed trip', () => {
		const analysis = buildAnalysis(closedTrip, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
		expect(analysis.settlementSource).toBe('snapshot');
		expect(analysis.settlement).toEqual(snapshot);
	});

	it('falls back to computation when the snapshot balances disagree', () => {
		const tampered: Trip = {
			...closedTrip,
			settlement: { ...snapshot, balances: { 'm-aman': 1, 'm-riya': -1 } }
		};
		const analysis = buildAnalysis(tampered, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
		expect(analysis.settlementSource).toBe('computed');
		expect(analysis.settlement.balances['m-aman']).toBe(490_000);
	});

	it('rejects structurally corrupt snapshots', () => {
		const corruptions: unknown[] = [
			{ ...snapshot, version: 2 },
			{ ...snapshot, transfers: 'nope' },
			{ ...snapshot, total: 1.5 },
			{ ...snapshot, balances: {} },
			{ ...snapshot, transfers: [{ from: 'm-riya', to: 'm-aman', amount: 1 }] }
		];
		for (const value of corruptions) {
			expect(
				sanitizeSnapshot(value as SettlementSnapshot, computed.settlement.balances)
			).toBeNull();
		}
		expect(sanitizeSnapshot(snapshot, computed.settlement.balances)).toEqual(snapshot);
	});

	it('can ignore the snapshot explicitly', () => {
		const analysis = buildAnalysis(closedTrip, MEMBERS, EXPENSES, {
			now: FIXTURE_NOW,
			useSnapshot: false
		});
		expect(analysis.settlementSource).toBe('computed');
	});

	it('computes when a closed trip has no snapshot', () => {
		const analysis = buildAnalysis({ ...closedTrip, settlement: null }, MEMBERS, EXPENSES, {
			now: FIXTURE_NOW
		});
		expect(analysis.settlementSource).toBe('computed');
	});

	it('computes when the trip is active even if a snapshot is present', () => {
		const analysis = buildAnalysis({ ...TRIP, settlement: snapshot }, MEMBERS, EXPENSES, {
			now: FIXTURE_NOW
		});
		expect(analysis.settlementSource).toBe('computed');
	});
});

describe('analysis display helpers', () => {
	it('filters non-zero days', () => {
		const analysis = buildAnalysis(TRIP, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
		expect(nonZeroDays(analysis.days)).toHaveLength(3);
	});

	it('sorts categories by size with a stable tie-break', () => {
		const analysis = buildAnalysis(TRIP, MEMBERS, EXPENSES, { now: FIXTURE_NOW });
		expect(
			categoriesBySize(analysis.categories)
				.slice(0, 3)
				.map((c) => c.category)
		).toEqual(['stay', 'food', 'transport']);
	});

	it('averages safely and counts trip days', () => {
		expect(averagePerMember(1_260_000, 4)).toBe(315_000);
		expect(averagePerMember(10, 3)).toBe(3);
		expect(averagePerMember(10, 0)).toBe(0);
		expect(tripDurationDays('2026-12-01', '2026-12-06')).toBe(6);
	});
});
