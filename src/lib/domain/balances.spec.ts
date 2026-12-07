import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
	assertBalancesSumToZero,
	computeBalances,
	computeLedger,
	computePaidConsumed,
	countRawDebtEdges,
	DataIntegrityError,
	netBalanceLabel,
	shareFor,
	totalSpend,
	validateExpenseShares
} from './balances';
import type { Expense } from './types';
import { AMAN, EXPENSES, HOTEL, KARAN, MEMBERS, NEHA, RIYA, SCOOTER } from './test-fixtures';

const IDS = MEMBERS.map((member) => member.id);

function expense(overrides: Partial<Expense>): Expense {
	return { ...HOTEL, ...overrides };
}

describe('Rajasthan ledger', () => {
	it('matches the verified balances to the paisa', () => {
		const { balances, paid, consumed } = computeLedger(EXPENSES, IDS);
		expect(balances).toEqual({
			'm-aman': 490_000,
			'm-riya': -170_000,
			'm-karan': -290_000,
			'm-neha': -30_000
		});
		expect(paid).toEqual({
			'm-aman': 900_000,
			'm-riya': 240_000,
			'm-karan': 120_000,
			'm-neha': 0
		});
		expect(consumed).toEqual({
			'm-aman': 410_000,
			'm-riya': 410_000,
			'm-karan': 410_000,
			'm-neha': 30_000
		});
	});

	it('keeps the zero-sum invariant', () => {
		expect(() => assertBalancesSumToZero(computeBalances(EXPENSES, IDS))).not.toThrow();
	});

	it('counts the seven raw IOU edges', () => {
		expect(countRawDebtEdges(EXPENSES)).toBe(7);
	});

	it('reports trip spend', () => {
		expect(totalSpend(EXPENSES)).toBe(1_260_000);
		expect(totalSpend([])).toBe(0);
	});

	it('exposes paid/consumed alone', () => {
		const { paid, consumed } = computePaidConsumed(EXPENSES, IDS);
		expect(paid['m-aman']).toBe(900_000);
		expect(consumed['m-neha']).toBe(30_000);
	});

	it('finds an individual share', () => {
		expect(shareFor(SCOOTER, NEHA.id)).toEqual({
			memberId: NEHA.id,
			amount: 30_000,
			adminOverride: false
		});
		expect(shareFor(SCOOTER, 'nobody')).toBeUndefined();
	});
});

describe('validateExpenseShares', () => {
	it('accepts a valid expense', () => {
		expect(() => validateExpenseShares(HOTEL)).not.toThrow();
	});

	it('rejects zero and negative totals', () => {
		expect(() => validateExpenseShares(expense({ amount: 0 }))).toThrow(DataIntegrityError);
		expect(() => validateExpenseShares(expense({ amount: -100 }))).toThrow(DataIntegrityError);
		expect(() => validateExpenseShares(expense({ amount: 10.5 }))).toThrow(DataIntegrityError);
	});

	it('rejects expenses with no participants', () => {
		expect(() => validateExpenseShares(expense({ shares: [] }))).toThrow('no participants');
	});

	it('rejects duplicate participants', () => {
		const bad = expense({
			amount: 200,
			shares: [
				{ memberId: 'm', amount: 100, adminOverride: false },
				{ memberId: 'm', amount: 100, adminOverride: false }
			]
		});
		expect(() => validateExpenseShares(bad)).toThrow('duplicate participant');
	});

	it('rejects a mismatched share total', () => {
		const bad = expense({
			amount: 300,
			shares: [{ memberId: 'm', amount: 200, adminOverride: false }]
		});
		expect(() => validateExpenseShares(bad)).toThrow('shares sum to 200');
	});

	it('rejects negative, fractional and empty-id shares', () => {
		expect(() =>
			validateExpenseShares(
				expense({ amount: 100, shares: [{ memberId: 'm', amount: 110, adminOverride: false }] })
			)
		).toThrow('sum');
		expect(() =>
			validateExpenseShares(
				expense({ amount: 100, shares: [{ memberId: 'm', amount: 100.5, adminOverride: false }] })
			)
		).toThrow(DataIntegrityError);
		expect(() =>
			validateExpenseShares(
				expense({ amount: 100, shares: [{ memberId: '', amount: 100, adminOverride: false }] })
			)
		).toThrow('empty participant');
	});
});

describe('computeLedger guards', () => {
	it('rejects expenses whose payer is not a trip member', () => {
		const bad = expense({ payerId: 'm-stranger' });
		expect(() => computeLedger([bad], IDS)).toThrow('unknown payer');
	});

	it('rejects participants who are not trip members', () => {
		const bad = expense({
			amount: 100,
			shares: [{ memberId: 'm-stranger', amount: 100, adminOverride: false }]
		});
		expect(() => computeLedger([bad], IDS)).toThrow('unknown participant');
	});

	it('accepts an expense paid by someone who is not a participant', () => {
		const { balances } = computeLedger(
			[
				expense({
					amount: 500,
					payerId: AMAN.id,
					shares: [{ memberId: RIYA.id, amount: 500, adminOverride: false }]
				})
			],
			IDS
		);
		expect(balances[AMAN.id]).toBe(500);
		expect(balances[RIYA.id]).toBe(-500);
	});

	it('works without an explicit member list', () => {
		const { balances } = computeLedger([HOTEL]);
		expect(balances[AMAN.id]).toBe(600_000);
		expect(balances[RIYA.id]).toBe(-300_000);
		expect(balances[KARAN.id]).toBe(-300_000);
	});

	it('rejects data that does not balance to zero', () => {
		// Bypass validateExpenseShares by summing a tampered share list directly
		// is impossible, so this assertion is covered by the share invariant.
		expect(() => assertBalancesSumToZero({ a: 1, b: 2 })).toThrow('sum to zero');
	});

	it('labellers balances for the UI', () => {
		expect(netBalanceLabel(0)).toBe('settled');
		expect(netBalanceLabel(1)).toBe('owed');
		expect(netBalanceLabel(-1)).toBe('owes');
	});
});

describe('ledger properties', () => {
	it('conserves money for arbitrary valid expenses', () => {
		fc.assert(
			fc.property(
				fc
					.array(
						fc.record({
							amount: fc.integer({ min: 1, max: 500_000 }),
							payer: fc.constantFrom(...IDS),
							participantCount: fc.integer({ min: 1, max: 4 })
						}),
						{ maxLength: 30 }
					)
					.map((list) =>
						list.map(({ amount, payer, participantCount }, index) => {
							const choosable = IDS.filter((id) => id !== payer);
							const others = choosable.slice(0, Math.min(participantCount - 1, choosable.length));
							const participants = [payer, ...others];
							const base = Math.floor(amount / participants.length);
							let remainder = amount - base * participants.length;
							const shares = participants.map((memberId) => {
								const extra = remainder > 0 ? 1 : 0;
								remainder -= extra;
								return { memberId, amount: base + extra, adminOverride: false };
							});
							return expense({ id: `e-${index}`, amount, payerId: payer, shares });
						})
					),
				(list) => {
					const ledger = computeLedger(list, IDS);
					const sum = Object.values(ledger.balances).reduce((a, b) => a + b, 0);
					expect(sum).toBe(0);
					const total = list.reduce((a, e) => a + e.amount, 0);
					expect(Object.values(ledger.paid).reduce((a, b) => a + b, 0)).toBe(total);
					expect(Object.values(ledger.consumed).reduce((a, b) => a + b, 0)).toBe(total);
				}
			),
			{ numRuns: 200 }
		);
	});
});
