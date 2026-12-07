import { dateKeyInTimeZone, nowIso } from '#lib/domain/dates';
import type { Member, MemberRole } from '#lib/domain/types';
import type { SessionUser } from '#lib/server/auth';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '#lib/server/errors';
import type { DataStore } from '#lib/server/repositories/types';
import { newRowId } from '#lib/server/ids';
import {
	assertActiveMember,
	assertAdmin,
	assertOpen,
	leftAtForDate,
	loadTripAccess,
	mutateTrip,
	recordActivity,
	staleConflict
} from './common';

async function loadTarget(store: DataStore, tripId: string, memberId: string): Promise<Member> {
	const target = await store.members.get(memberId);
	if (!target || target.tripId !== tripId) {
		throw new NotFoundError('That member is not part of this trip.');
	}
	return target;
}

function assertSelfOrAdmin(actor: Member, target: Member): void {
	if (actor.id !== target.id && actor.role !== 'admin') {
		throw new ForbiddenError('You can only change your own membership.');
	}
}

export async function updateMemberName(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { memberId: string; version: number; displayName: string }
): Promise<Member> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	const target = await loadTarget(store, tripId, input.memberId);
	assertSelfOrAdmin(access.member, target);
	if (target.id === access.member.id) assertActiveMember(access.member);

	return mutateTrip(store, tripId, async (tx) => {
		const updated = await tx.members.update(target.id, input.version, {
			displayName: input.displayName
		});
		if (!updated) throw staleConflict('member');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'member.name',
			entity: 'member',
			entityId: target.id,
			summary:
				target.id === access.member.id
					? 'Updated their display name'
					: `Renamed ${target.displayName} to ${updated.displayName}`,
			before: { displayName: target.displayName },
			after: { displayName: updated.displayName }
		});
		return updated;
	});
}

export async function updateMemberUpi(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { memberId: string; version: number; upiId: string | null }
): Promise<Member> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	const target = await loadTarget(store, tripId, input.memberId);
	assertSelfOrAdmin(access.member, target);
	if (target.id === access.member.id) assertActiveMember(access.member);

	return mutateTrip(store, tripId, async (tx) => {
		const updated = await tx.members.update(target.id, input.version, {
			upiId: input.upiId
		});
		if (!updated) throw staleConflict('member');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'member.upi',
			entity: 'member',
			entityId: target.id,
			summary: `${updated.displayName} ${input.upiId ? 'saved a UPI ID' : 'removed their UPI ID'}`,
			before: { upiId: target.upiId },
			after: { upiId: updated.upiId }
		});
		return updated;
	});
}

export async function updateMemberRole(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { memberId: string; version: number; role: MemberRole }
): Promise<Member> {
	const access = await loadTripAccess(store, tripId, user);
	assertAdmin(access.member);
	assertOpen(access.trip);
	const target = await loadTarget(store, tripId, input.memberId);
	if (target.role === input.role) return target;

	if (target.role === 'admin' && input.role === 'member') {
		const otherActiveAdmins = access.members.filter(
			(member) => member.id !== target.id && member.role === 'admin' && member.leftAt === null
		);
		if (otherActiveAdmins.length === 0) {
			throw new ValidationError(
				'A trip needs at least one active admin. Promote someone else first.'
			);
		}
	}

	return mutateTrip(store, tripId, async (tx) => {
		const updated = await tx.members.update(target.id, input.version, { role: input.role });
		if (!updated) throw staleConflict('member');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'member.role',
			entity: 'member',
			entityId: target.id,
			summary: `${updated.displayName} is now ${input.role === 'admin' ? 'an admin' : 'a member'}`,
			before: { role: target.role },
			after: { role: updated.role }
		});
		return updated;
	});
}

export async function markMemberLeft(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { memberId: string; version: number; leftDate: string }
): Promise<Member> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	const target = await loadTarget(store, tripId, input.memberId);
	assertSelfOrAdmin(access.member, target);
	if (target.leftAt) throw new ConflictError(`${target.displayName} is already marked as left.`);

	const joinedDate = dateKeyInTimeZone(target.joinedAt, access.trip.timezone);
	if (input.leftDate < joinedDate) {
		throw new ValidationError(
			`${target.displayName} joined on ${joinedDate}; a leave date cannot be earlier.`,
			{ leftDate: 'Pick a date on or after the join date.' }
		);
	}

	const leftAt = leftAtForDate(input.leftDate, access.trip.timezone);
	if (target.role === 'admin') {
		const otherActiveAdmins = access.members.filter(
			(member) => member.id !== target.id && member.role === 'admin' && member.leftAt === null
		);
		if (otherActiveAdmins.length === 0) {
			throw new ValidationError(
				'A trip needs at least one active admin. Promote someone else first.'
			);
		}
	}

	return mutateTrip(store, tripId, async (tx) => {
		const updated = await tx.members.update(target.id, input.version, { leftAt });
		if (!updated) throw staleConflict('member');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'member.leave',
			entity: 'member',
			entityId: target.id,
			summary: `${updated.displayName} left on ${input.leftDate}; earlier expenses are unchanged`,
			before: { leftAt: target.leftAt },
			after: { leaveDate: input.leftDate, leftAt }
		});
		return updated;
	});
}

export async function undoMemberLeave(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { memberId: string; version: number }
): Promise<Member> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	const target = await loadTarget(store, tripId, input.memberId);
	assertSelfOrAdmin(access.member, target);
	if (!target.leftAt) throw new ConflictError(`${target.displayName} has not left the trip.`);

	return mutateTrip(store, tripId, async (tx) => {
		const updated = await tx.members.update(target.id, input.version, { leftAt: null });
		if (!updated) throw staleConflict('member');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'member.undo_leave',
			entity: 'member',
			entityId: target.id,
			summary: `${updated.displayName} is back on the trip; future expenses include them again`,
			before: { leftAt: target.leftAt },
			after: { leftAt: null }
		});
		return updated;
	});
}

/** The current user's own membership row, with a friendly guard. */
export async function requireSelfMember(
	store: DataStore,
	tripId: string,
	user: SessionUser
): Promise<Member> {
	const member = await store.members.findByTripUser(tripId, user.id);
	if (!member) throw new ForbiddenError('You are not a member of this trip.');
	return member;
}

export function memberSince(member: Member, timezone: string): string {
	return dateKeyInTimeZone(member.joinedAt, timezone);
}

export function memberUntil(member: Member, timezone: string): string | null {
	return member.leftAt ? dateKeyInTimeZone(member.leftAt, timezone) : null;
}

export function freshness(member: Member): string {
	return member.updatedAt || nowIso();
}

export async function addMemberByAdmin(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { displayName: string; upiId?: string | null }
): Promise<Member> {
	const access = await loadTripAccess(store, tripId, user);
	assertAdmin(access.member);
	assertOpen(access.trip);

	const name = input.displayName.trim();
	if (!name) {
		throw new ValidationError('Enter a display name for the new member.', {
			displayName: 'Enter a name'
		});
	}

	const now = nowIso();
	const member: Member = {
		id: newRowId('me'),
		tripId,
		userId: newRowId('usr'),
		displayName: name,
		upiId: input.upiId?.trim() || null,
		role: 'member',
		joinedAt: now,
		leftAt: null,
		version: 1,
		createdAt: now,
		updatedAt: now
	};

	return mutateTrip(store, tripId, async (tx) => {
		await tx.members.create(member);
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'member.join',
			entity: 'member',
			entityId: member.id,
			summary: `${access.member.displayName} added ${member.displayName} to the trip`,
			after: { displayName: member.displayName, role: 'member' }
		});
		return member;
	});
}
