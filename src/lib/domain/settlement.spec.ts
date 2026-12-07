import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
	membersWhoAreOwed,
	membersWhoOwe,
	simplifyDebts,
	totalOwed,
	totalToReceive,
	validateSettlement
} from './settlement';
import { computeBalances } from './balances';
import { EXPENSES, MEMBERS } from './test-fixtures';

const FIXTURE_BALANCES = computeBalances(
	EXPENSES,
	MEMBERS.map((member) => member.id)
);

describe('Rajasthan settlement', () => {
	it('turns seven IOUs into exactly three payments', () => {
		expect(simplifyDebts(FIXTURE_BALANCES)).toEqual([
			{ from: 'm-karan', to: 'm-aman', amount: 290_000 },
			{ from: 'm-riya', to: 'm-aman', amount: 170_000 },
			{ from: 'm-neha', to: 'm-aman', amount: 30_000 }
		]);
	});

	it('settles every balance exactly', () => {
		expect(() =>
			validateSettlement(FIXTURE_BALANCES, simplifyDebts(FIXTURE_BALANCES))
		).not.toThrow();
	});

	it('reports the amount moving and the totals owed', () => {
		expect(totalOwed(FIXTURE_BALANCES)).toBe(490_000);
		expect(totalToReceive(FIXTURE_BALANCES)).toBe(490_000);
		expect(membersWhoOwe(FIXTURE_BALANCES)).toEqual(['m-karan', 'm-riya', 'm-neha']);
		expect(membersWhoAreOwed(FIXTURE_BALANCES)).toEqual(['m-aman']);
	});
});

describe('simplifyDebts', () => {
	it('does nothing when everyone is settled', () => {
		expect(simplifyDebts({})).toEqual([]);
		expect(simplifyDebts({ a: 0, b: 0 })).toEqual([]);
	});

	it('nets out a circular debt before matching', () => {
		expect(simplifyDebts({ a: 500, b: -500 })).toEqual([{ from: 'b', to: 'a', amount: 500 }]);
		expect(simplifyDebts({ a: 0, b: 0, c: 0 })).toEqual([]);
	});

	it('breaks ties deterministically by member id', () => {
		expect(simplifyDebts({ d: 500, c: 500, b: -500, a: -500 })).toEqual([
			{ from: 'a', to: 'c', amount: 500 },
			{ from: 'b', to: 'd', amount: 500 }
		]);
	});

	it('is independent of key insertion order', () => {
		const one = { a: 800, b: -300, c: -500 };
		const two = { c: -500, b: -300, a: 800 };
		expect(simplifyDebts(one)).toEqual(simplifyDebts(two));
	});

	it('splits a debtor across several creditors', () => {
		const transfers = simplifyDebts({ a: 400, b: 600, c: -1000 });
		expect(transfers).toEqual([
			{ from: 'c', to: 'b', amount: 600 },
			{ from: 'c', to: 'a', amount: 400 }
		]);
	});

	it('handles single-paisa balances', () => {
		expect(simplifyDebts({ a: 1, b: 1, c: -2 })).toEqual([
			{ from: 'c', to: 'a', amount: 1 },
			{ from: 'c', to: 'b', amount: 1 }
		]);
	});

	it('rejects non-integer or unbalanced input', () => {
		expect(() => simplifyDebts({ a: 1.5, b: -1.5 })).toThrow('integer');
		expect(() => simplifyDebts({ a: 100, b: -99 })).toThrow('sum to zero');
		expect(() => simplifyDebts({ '': 100, a: -100 })).toThrow('Invalid member id');
	});

	it('never needs more than n-1 transfers (property test)', () => {
		fc.assert(
			fc.property(
				fc.array(fc.integer({ min: -1_000_000, max: 1_000_000 }), {
					minLength: 1,
					maxLength: 24
				}),
				(values) => {
					const balances: Record<string, number> = {};
					let sum = 0;
					values.forEach((value, index) => {
						balances[`m${String(index).padStart(2, '0')}`] = value;
						sum += value;
					});
					// Force the invariant by absorbing the residual in a final member.
					const ids = Object.keys(balances);
					if (ids.length > 0) {
						const last = ids[ids.length - 1];
						balances[last] -= sum;
					}
					const transfers = simplifyDebts(balances);
					expect(() => validateSettlement(balances, transfers)).not.toThrow();
					const nonZero = Object.values(balances).filter((value) => value !== 0).length;
					expect(transfers.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1));
					for (const transfer of transfers) {
						expect(Number.isSafeInteger(transfer.amount)).toBe(true);
						expect(transfer.amount).toBeGreaterThan(0);
						expect(transfer.from).not.toBe(transfer.to);
					}
				}
			),
			{ numRuns: 400 }
		);
	});

	it('conserves every minor unit through settlement (property test)', () => {
		fc.assert(
			fc.property(
				fc.array(fc.integer({ min: 0, max: 50_000 }), { minLength: 2, maxLength: 12 }),
				(credits) => {
					const balances: Record<string, number> = {};
					let totalCredit = 0;
					credits.forEach((value, index) => {
						balances[`c${index}`] = value;
						totalCredit += value;
					});
					const debtorId = 'd0';
					balances[debtorId] = -totalCredit;
					const transfers = simplifyDebts(balances);
					const moved = transfers.reduce((sum, transfer) => sum + transfer.amount, 0);
					expect(moved).toBe(totalCredit);
				}
			),
			{ numRuns: 300 }
		);
	});
});

describe('validateSettlement', () => {
	it('rejects zero, negative, fractional and self transfers', () => {
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'b', to: 'a', amount: 0 }])
		).toThrow('positive');
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'b', to: 'a', amount: -1 }])
		).toThrow('positive');
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'b', to: 'a', amount: 1.5 }])
		).toThrow('positive');
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'a', to: 'a', amount: 1 }])
		).toThrow(/self-transfer/i);
	});

	it('rejects unknown members and leftover balances', () => {
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'z', to: 'a', amount: 10 }])
		).toThrow('Unknown debtor');
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'b', to: 'z', amount: 10 }])
		).toThrow('Unknown creditor');
		expect(() => validateSettlement({ a: 10, b: -10 }, [])).toThrow('still');
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'b', to: 'a', amount: 9 }])
		).toThrow('still');
	});

	it('allows overpaying a creditor to fail safely', () => {
		expect(() =>
			validateSettlement({ a: 10, b: -10 }, [{ from: 'b', to: 'a', amount: 11 }])
		).toThrow('still');
	});
});
