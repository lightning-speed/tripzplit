import { describe, expect, it } from 'vitest';
import {
	activeMembers,
	eligibleMembers,
	ineligibilityReason,
	ineligibleMembers,
	isAdmin,
	isEligible,
	membershipWindow,
	partitionMembers
} from './eligibility';
import type { Member } from './types';
import { AMAN, KARAN, MEMBERS, NEHA, RIYA, TRIP } from './test-fixtures';

const TZ = TRIP.timezone;

function member(overrides: Partial<Member>): Member {
	return { ...KARAN, ...overrides };
}

describe('membershipWindow', () => {
	it('uses calendar days in the trip timezone', () => {
		expect(membershipWindow(NEHA, TZ)).toEqual({
			joinedDate: '2026-12-04',
			leftDate: null
		});
		// 23:59:59 UTC on 3 Dec is 05:29:59 IST on 4 Dec.
		const lateJoiner = member({ joinedAt: '2026-12-03T23:59:59.000Z', leftAt: null });
		expect(membershipWindow(lateJoiner, TZ).joinedDate).toBe('2026-12-04');
		// 18:29:59 UTC on 3 Dec is 23:59:59 IST the same day.
		const leaver = member({ joinedAt: AMAN.joinedAt, leftAt: '2026-12-03T18:29:59.000Z' });
		expect(membershipWindow(leaver, TZ).leftDate).toBe('2026-12-03');
	});

	it('throws on an invalid timezone', () => {
		expect(() => membershipWindow(NEHA, 'Nowhere/Land')).toThrow();
	});
});

describe('isEligible', () => {
	it('includes a member from their join day, not the day before', () => {
		expect(isEligible(NEHA, '2026-12-03', TZ)).toBe(false);
		expect(isEligible(NEHA, '2026-12-04', TZ)).toBe(true);
		expect(isEligible(NEHA, '2026-12-05', TZ)).toBe(true);
	});

	it('includes a member through their leave day, not after', () => {
		const leaver = member({ leftAt: '2026-12-03T18:29:59.000Z' });
		expect(isEligible(leaver, '2026-12-02', TZ)).toBe(true);
		expect(isEligible(leaver, '2026-12-03', TZ)).toBe(true);
		expect(isEligible(leaver, '2026-12-04', TZ)).toBe(false);
	});

	it('treats midnight IST as the next calendar day', () => {
		const leaver = member({ leftAt: '2026-12-03T18:30:00.000Z' }); // 00:00 IST on the 4th
		expect(isEligible(leaver, '2026-12-04', TZ)).toBe(true);
		expect(isEligible(leaver, '2026-12-05', TZ)).toBe(false);
	});

	it('respects the trip timezone rather than UTC', () => {
		// 02:00 UTC on 4 Dec is 07:30 IST on 4 Dec but 3 Dec 18:00 in Los Angeles.
		const joiner = member({ joinedAt: '2026-12-04T02:00:00.000Z', leftAt: null });
		expect(isEligible(joiner, '2026-12-04', 'Asia/Kolkata')).toBe(true);
		expect(isEligible(joiner, '2026-12-03', 'Asia/Kolkata')).toBe(false);
		expect(isEligible(joiner, '2026-12-03', 'America/Los_Angeles')).toBe(true);
		expect(isEligible(joiner, '2026-12-02', 'America/Los_Angeles')).toBe(false);
	});

	it('works for a member who joins and leaves on the same day', () => {
		const dayTripper = member({
			joinedAt: '2026-12-04T04:30:00.000Z',
			leftAt: '2026-12-04T14:30:00.000Z'
		});
		expect(isEligible(dayTripper, '2026-12-04', TZ)).toBe(true);
		expect(isEligible(dayTripper, '2026-12-03', TZ)).toBe(false);
		expect(isEligible(dayTripper, '2026-12-05', TZ)).toBe(false);
	});

	it('rejects an invalid expense date', () => {
		expect(() => isEligible(NEHA, '2026-13-01', TZ)).toThrow('Invalid expense date');
		expect(() => isEligible(NEHA, '', TZ)).toThrow('Invalid expense date');
	});
});

describe('partitioning helpers', () => {
	it('splits eligible and ineligible members for the scooter date', () => {
		const { eligible, ineligible } = partitionMembers(MEMBERS, '2026-12-04', TZ);
		expect(eligible.map((m) => m.displayName)).toEqual(['Aman', 'Riya', 'Karan', 'Neha']);
		expect(ineligible).toEqual([]);
	});

	it('excludes Neha before she joins', () => {
		expect(eligibleMembers(MEMBERS, '2026-12-03', TZ).map((m) => m.id)).toEqual([
			AMAN.id,
			RIYA.id,
			KARAN.id
		]);
		expect(ineligibleMembers(MEMBERS, '2026-12-03', TZ).map((m) => m.id)).toEqual([NEHA.id]);
	});

	it('lists active members and identifies admins', () => {
		const left = member({ id: 'm-left', leftAt: '2026-12-02T00:00:00.000Z' });
		expect(activeMembers([...MEMBERS, left]).map((m) => m.id)).not.toContain('m-left');
		expect(isAdmin(AMAN)).toBe(true);
		expect(isAdmin(RIYA)).toBe(false);
		expect(isAdmin(null)).toBe(false);
		expect(isAdmin(undefined)).toBe(false);
	});
});

describe('ineligibilityReason', () => {
	it('explains early and late participation', () => {
		expect(ineligibilityReason(NEHA, '2026-12-01', TZ)).toContain('joined on 2026-12-04');
		const leaver = member({ leftAt: '2026-12-03T18:29:59.000Z' });
		expect(ineligibilityReason(leaver, '2026-12-05', TZ)).toContain('left on 2026-12-03');
		expect(ineligibilityReason(NEHA, '2026-12-04', TZ)).toBeNull();
		expect(ineligibilityReason(AMAN, '2026-12-03', TZ)).toBeNull();
	});
});
