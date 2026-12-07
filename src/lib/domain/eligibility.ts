import { dateKeyInTimeZone, isValidDateOnly } from './dates';
import type { Member } from './types';

/**
 * Membership is a single inclusive window, at calendar-day granularity in the
 * trip's timezone. This is a documented design decision: expense dates are
 * date-only, so comparing a join time-of-day would be arbitrary.
 */
export interface MembershipWindow {
	joinedDate: string;
	leftDate: string | null;
}

export function membershipWindow(member: Member, timeZone: string): MembershipWindow {
	const joinedDate = dateKeyInTimeZone(member.joinedAt, timeZone);
	const leftDate = member.leftAt ? dateKeyInTimeZone(member.leftAt, timeZone) : null;
	return { joinedDate, leftDate };
}

export function isEligible(member: Member, expenseDate: string, timeZone: string): boolean {
	if (!isValidDateOnly(expenseDate)) throw new Error('Invalid expense date');
	const { joinedDate, leftDate } = membershipWindow(member, timeZone);
	if (expenseDate < joinedDate) return false;
	if (leftDate !== null && expenseDate > leftDate) return false;
	return true;
}

export function eligibleMembers(
	members: readonly Member[],
	expenseDate: string,
	timeZone: string
): Member[] {
	return members.filter((member) => isEligible(member, expenseDate, timeZone));
}

export function ineligibleMembers(
	members: readonly Member[],
	expenseDate: string,
	timeZone: string
): Member[] {
	return members.filter((member) => !isEligible(member, expenseDate, timeZone));
}

export function partitionMembers(
	members: readonly Member[],
	expenseDate: string,
	timeZone: string
): { eligible: Member[]; ineligible: Member[] } {
	const eligible: Member[] = [];
	const ineligible: Member[] = [];
	for (const member of members) {
		(isEligible(member, expenseDate, timeZone) ? eligible : ineligible).push(member);
	}
	return { eligible, ineligible };
}

/** Members still on the trip (not marked as left). */
export function activeMembers(members: readonly Member[]): Member[] {
	return members.filter((member) => member.leftAt === null);
}

export function isAdmin(member: Member | null | undefined): boolean {
	return member?.role === 'admin';
}

/** Human explanation used by the UI and by server validation errors. */
export function ineligibilityReason(
	member: Member,
	expenseDate: string,
	timeZone: string
): string | null {
	const { joinedDate, leftDate } = membershipWindow(member, timeZone);
	if (expenseDate < joinedDate) {
		return `${member.displayName} joined on ${joinedDate}`;
	}
	if (leftDate !== null && expenseDate > leftDate) {
		return `${member.displayName} left on ${leftDate}`;
	}
	return null;
}
