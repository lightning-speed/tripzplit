import { nowIso } from '#lib/domain/dates';
import { insertPositionAfter, reorderPosition, sortStops } from '#lib/domain/route';
import type { Stop, TravelMode } from '#lib/domain/types';
import type { SessionUser } from '#lib/server/auth';
import {
	ConflictError,
	isUniqueConflict,
	NotFoundError,
	ValidationError
} from '#lib/server/errors';
import { newRowId } from '#lib/server/ids';
import type { DataStore } from '#lib/server/repositories/types';
import {
	assertActiveMember,
	assertAdmin,
	assertOpen,
	loadTripAccess,
	mutateTrip,
	recordActivity,
	retryableConflict,
	staleConflict
} from './common';

async function requireStop(store: DataStore, tripId: string, stopId: string): Promise<Stop> {
	const stop = await store.stops.get(stopId);
	if (!stop || stop.tripId !== tripId) throw new NotFoundError('That stop no longer exists.');
	return stop;
}

export interface StopInput {
	name: string;
	arriveAt: string | null;
	departAt: string | null;
	stayMinutes: number | null;
	notes: string | null;
	modeToNext: TravelMode | null;
}

export async function addStop(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: StopInput & { afterStopId: string }
): Promise<Stop> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	assertActiveMember(access.member);

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const stops = await tx.stops.listByTrip(tripId);
		let position: string;
		try {
			position = insertPositionAfter(stops, input.afterStopId);
		} catch (error) {
			throw new ValidationError((error as Error).message);
		}
		const now = nowIso();
		const stop: Stop = {
			id: newRowId('st'),
			tripId,
			name: input.name,
			position,
			arriveAt: input.arriveAt,
			departAt: input.departAt,
			stayMinutes: input.stayMinutes,
			notes: input.notes,
			modeToNext: input.modeToNext,
			version: 1,
			createdAt: now,
			updatedAt: now
		};
		try {
			await tx.stops.create(stop);
		} catch (error) {
			if (isUniqueConflict(error)) {
				throw retryableConflict('Another stop landed in the same spot. Retrying with fresh order…');
			}
			throw error;
		}
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'stop.add',
			entity: 'stop',
			entityId: stop.id,
			summary: `${access.member.displayName} added “${stop.name}” to the route`,
			after: { name: stop.name, position: stop.position }
		});
		return stop;
	});
}

export async function updateStop(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: StopInput & { id: string; version: number }
): Promise<Stop> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	assertActiveMember(access.member);
	const before = await requireStop(store, tripId, input.id);

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const updated = await tx.stops.update(input.id, input.version, {
			name: input.name,
			arriveAt: input.arriveAt,
			departAt: input.departAt,
			stayMinutes: input.stayMinutes,
			notes: input.notes,
			modeToNext: input.modeToNext
		});
		if (!updated) throw staleConflict('stop');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'stop.update',
			entity: 'stop',
			entityId: updated.id,
			summary: `${access.member.displayName} updated “${updated.name}”`,
			before: {
				name: before.name,
				arriveAt: before.arriveAt,
				departAt: before.departAt,
				stayMinutes: before.stayMinutes,
				notes: before.notes,
				modeToNext: before.modeToNext
			},
			after: {
				name: updated.name,
				arriveAt: updated.arriveAt,
				departAt: updated.departAt,
				stayMinutes: updated.stayMinutes,
				notes: updated.notes,
				modeToNext: updated.modeToNext
			}
		});
		return updated;
	});
}

export async function moveStop(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { id: string; version: number; direction: 'up' | 'down' }
): Promise<Stop> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	assertActiveMember(access.member);

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const stops = await tx.stops.listByTrip(tripId);
		let position: string | null;
		try {
			position = reorderPosition(stops, input.id, input.direction);
		} catch (error) {
			throw new ValidationError((error as Error).message);
		}
		if (position === null) {
			throw new ValidationError(
				'Origin and destination are fixed, and this stop cannot move further in that direction.'
			);
		}
		try {
			const updated = await tx.stops.update(input.id, input.version, { position });
			if (!updated) throw staleConflict('stop');
			const ordered = sortStops(stops.map((stop) => (stop.id === updated.id ? updated : stop)));
			const index = ordered.findIndex((stop) => stop.id === updated.id);
			await recordActivity(tx, {
				tripId,
				actor: user,
				actorName: access.member.displayName,
				action: 'stop.move',
				entity: 'stop',
				entityId: updated.id,
				summary: `${access.member.displayName} moved “${updated.name}” to position ${index + 1}`,
				before: { position: stops.find((stop) => stop.id === updated.id)?.position ?? null },
				after: { position: updated.position }
			});
			return updated;
		} catch (error) {
			if (isUniqueConflict(error)) {
				throw retryableConflict('The route changed at the same time. Re-applying the move…');
			}
			throw error;
		}
	});
}

export async function setTravelMode(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { id: string; version: number; modeToNext: TravelMode | null }
): Promise<Stop> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	assertActiveMember(access.member);

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const updated = await tx.stops.update(input.id, input.version, {
			modeToNext: input.modeToNext
		});
		if (!updated) throw staleConflict('stop');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'stop.mode',
			entity: 'stop',
			entityId: updated.id,
			summary: `${access.member.displayName} set the leg to ${updated.modeToNext ?? 'unspecified'}`,
			after: { modeToNext: updated.modeToNext }
		});
		return updated;
	});
}

export async function deleteStop(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { id: string; version: number }
): Promise<void> {
	const access = await loadTripAccess(store, tripId, user);
	assertAdmin(access.member);
	assertActiveMember(access.member);
	assertOpen(access.trip);
	const before = await requireStop(store, tripId, input.id);

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const stops = sortStops(await tx.stops.listByTrip(tripId));
		const index = stops.findIndex((stop) => stop.id === input.id);
		if (index === -1) throw new NotFoundError('That stop no longer exists.');
		if (stops.length <= 2) {
			throw new ValidationError('A route needs an origin and a destination; edit them instead.');
		}
		if (index === 0 || index === stops.length - 1) {
			throw new ValidationError('Origin and destination are fixed; edit them instead of deleting.');
		}
		const deleted = await tx.stops.softDelete(input.id, input.version, nowIso());
		if (!deleted) throw staleConflict('stop');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'stop.delete',
			entity: 'stop',
			entityId: input.id,
			summary: `${access.member.displayName} removed “${before.name}” from the route`,
			before: { name: before.name, position: before.position }
		});
	});
}

export function assertStopBelongsToTrip(stop: Stop | null, tripId: string): asserts stop is Stop {
	if (!stop || stop.tripId !== tripId)
		throw new ConflictError('That stop is no longer part of this trip.');
}
