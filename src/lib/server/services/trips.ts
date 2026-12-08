import { addDays, nowIso, todayInTimeZone } from '#lib/domain/dates';
import { buildAnalysis, createSnapshot } from '#lib/domain/analytics';
import { computeLedger } from '#lib/domain/balances';
import { initialPositions, validateRoute, type StopWarning } from '#lib/domain/route';
import type {
	Expense,
	Member,
	MemberWithTotals,
	Stop,
	Trip,
	TripAnalysis,
	Activity
} from '#lib/domain/types';
import type { CreateTripInput, TripSettingsInput } from '#lib/domain/schemas';
import type { SessionUser } from '#lib/server/auth';
import { isUniqueConflict, ConflictError, NotFoundError, ForbiddenError } from '#lib/server/errors';
import { generateJoinCode, newRowId } from '#lib/server/ids';
import type { DataStore } from '#lib/server/repositories/types';
import { ensureProfile } from './profiles';
import {
	assertAdmin,
	assertOpen,
	displayNameFor,
	loadTripAccess,
	mutateTrip,
	recordActivity,
	retryableConflict,
	staleConflict,
	type TripAccess
} from './common';

export interface TripSummary {
	trip: Trip;
	member: Member;
	role: Member['role'];
	memberCount: number;
	activeCount: number;
	expenseCount: number;
	total: number;
	myNet: number;
}

export interface TripWorkspace extends TripAccess {
	stops: Stop[];
	expenses: Expense[];
	activity: Activity[];
	analysis: TripAnalysis;
	membersWithTotals: MemberWithTotals[];
	warnings: StopWarning[];
}

async function freshJoinCode(store: DataStore): Promise<string> {
	for (let attempt = 0; attempt < 12; attempt++) {
		const code = generateJoinCode();
		if (!(await store.trips.getByJoinCode(code))) return code;
	}
	throw new ConflictError('Could not reserve a join code. Please try again.');
}

export async function createTrip(
	store: DataStore,
	user: SessionUser,
	input: CreateTripInput
): Promise<{ trip: Trip; member: Member }> {
	const existing = await store.trips.getByClientRequestId(input.clientRequestId);
	if (existing) {
		const member = await store.members.findByTripUser(existing.id, user.id);
		if (!member) {
			throw new ForbiddenError('That request id belongs to a different trip.');
		}
		return { trip: existing, member };
	}

	for (let attempt = 0; attempt < 6; attempt++) {
		try {
			return await store.transaction(async (tx) => {
				const code = await freshJoinCode(tx);
				const now = nowIso();
				const profile = await ensureProfile(tx, user);
				const memberName = profile.displayName || displayNameFor(user);
				const tripId = newRowId('tr');
				const trip: Trip = {
					id: tripId,
					name: input.name,
					origin: input.origin,
					destination: input.destination,
					startDate: input.startDate,
					endDate: input.endDate,
					baseCurrency: input.baseCurrency.toUpperCase(),
					timezone: input.timezone,
					joinCode: code,
					status: 'active',
					closedAt: null,
					settlement: null,
					version: 1,
					revision: 1,
					createdBy: user.id,
					isDemo: false,
					cover: (input.cover ?? 'compass') as Trip['cover'],
					description: input.description ?? null,
					clientRequestId: input.clientRequestId,
					createdAt: now,
					updatedAt: now
				};
				await tx.trips.create(trip);

				const member: Member = {
					id: newRowId('me'),
					tripId,
					userId: user.id,
					displayName: memberName,
					upiId: null,
					role: 'admin',
					joinedAt: now,
					leftAt: null,
					version: 1,
					createdAt: now,
					updatedAt: now
				};
				await tx.members.create(member);

				const [originPosition, destinationPosition] = initialPositions();
				await tx.stops.create({
					id: newRowId('st'),
					tripId,
					name: input.origin,
					position: originPosition,
					arriveAt: null,
					departAt: null,
					stayMinutes: null,
					notes: null,
					modeToNext: null,
					version: 1,
					createdAt: now,
					updatedAt: now
				});
				await tx.stops.create({
					id: newRowId('st'),
					tripId,
					name: input.destination,
					position: destinationPosition,
					arriveAt: null,
					departAt: null,
					stayMinutes: null,
					notes: null,
					modeToNext: null,
					version: 1,
					createdAt: now,
					updatedAt: now
				});

				await recordActivity(tx, {
					tripId,
					actor: user,
					actorName: memberName,
					action: 'trip.create',
					entity: 'trip',
					entityId: tripId,
					summary: `${memberName} created “${trip.name}”`,
					after: {
						name: trip.name,
						origin: trip.origin,
						destination: trip.destination,
						startDate: trip.startDate,
						endDate: trip.endDate,
						baseCurrency: trip.baseCurrency
					}
				});
				return { trip, member };
			});
		} catch (error) {
			if (isUniqueConflict(error)) {
				const raced = await store.trips.getByClientRequestId(input.clientRequestId);
				if (raced) {
					const member = await store.members.findByTripUser(raced.id, user.id);
					if (member) return { trip: raced, member };
				}
				// A join-code collision: try again with a fresh code.
				if (attempt < 5) continue;
			}
			throw error;
		}
	}
	throw new ConflictError('Could not create the trip. Please try again.');
}

export async function listTripsForUser(
	store: DataStore,
	user: SessionUser
): Promise<TripSummary[]> {
	const memberships = await store.members.listByUser(user.id);
	if (memberships.length === 0) return [];
	const trips = await store.trips.listByIds(memberships.map((membership) => membership.tripId));
	const byId = new Map(trips.map((trip) => [trip.id, trip]));

	const summaries = await Promise.all(
		memberships.map(async (member): Promise<TripSummary | null> => {
			const trip = byId.get(member.tripId);
			if (!trip) return null;
			const [members, expenses] = await Promise.all([
				store.members.listByTrip(trip.id),
				store.expenses.listByTrip(trip.id)
			]);
			const ledger = computeLedger(
				expenses,
				members.map((entry) => entry.id)
			);
			return {
				trip,
				member,
				role: member.role,
				memberCount: members.length,
				activeCount: members.filter((entry) => entry.leftAt === null).length,
				expenseCount: expenses.length,
				total: expenses.reduce((acc, expense) => acc + expense.amount, 0),
				myNet: ledger.balances[member.id] ?? 0
			};
		})
	);

	return summaries
		.filter((summary): summary is TripSummary => summary !== null)
		.sort(
			(a, b) =>
				b.trip.updatedAt.localeCompare(a.trip.updatedAt) ||
				b.trip.createdAt.localeCompare(a.trip.createdAt) ||
				a.trip.id.localeCompare(b.trip.id)
		);
}

export async function getTripWorkspace(
	store: DataStore,
	tripId: string,
	user: SessionUser
): Promise<TripWorkspace> {
	const access = await loadTripAccess(store, tripId, user);
	const [stops, expenses, activity] = await Promise.all([
		store.stops.listByTrip(tripId),
		store.expenses.listByTrip(tripId),
		store.activity.listByTrip(tripId, 40)
	]);
	const analysis = buildAnalysis(access.trip, access.members, expenses);
	const membersWithTotals: MemberWithTotals[] = access.members.map((member) => {
		const totals = analysis.perMember.find((entry) => entry.memberId === member.id);
		return {
			...member,
			paid: totals?.paid ?? 0,
			consumed: totals?.consumed ?? 0,
			net: totals?.net ?? 0
		};
	});
	return {
		...access,
		stops,
		expenses,
		activity,
		analysis,
		membersWithTotals,
		warnings: validateRoute(stops)
	};
}

export async function previewJoinCode(
	store: DataStore,
	code: string
): Promise<{
	trip: Pick<
		Trip,
		'id' | 'name' | 'origin' | 'destination' | 'startDate' | 'endDate' | 'cover' | 'status'
	>;
	memberCount: number;
}> {
	const trip = await store.trips.getByJoinCode(code.trim().toUpperCase());
	if (!trip) throw new NotFoundError('That invite code does not match a trip.');
	const members = await store.members.listByTrip(trip.id);
	return {
		trip: {
			id: trip.id,
			name: trip.name,
			origin: trip.origin,
			destination: trip.destination,
			startDate: trip.startDate,
			endDate: trip.endDate,
			cover: trip.cover,
			status: trip.status
		},
		memberCount: members.length
	};
}

export async function joinTrip(
	store: DataStore,
	user: SessionUser,
	input: { code: string; displayName?: string }
): Promise<{ trip: Trip; member: Member }> {
	const code = input.code.trim().toUpperCase();
	const found = await store.trips.getByJoinCode(code);
	if (!found) throw new NotFoundError('That invite code does not match a trip.');
	if (found.status === 'closed') {
		throw new ForbiddenError('This trip has closed. Ask the admin to reopen it before joining.');
	}

	const [existing, profile] = await Promise.all([
		store.members.findByTripUser(found.id, user.id),
		ensureProfile(store, user)
	]);
	if (existing) return { trip: found, member: existing };
	// Profile name is the source of truth so trip membership stays consistent.
	const displayName = (
		profile.displayName?.trim() ||
		input.displayName?.trim() ||
		displayNameFor(user)
	).slice(0, 60);

	const result = await mutateTrip(store, found.id, async (tx, trip) => {
		if (trip.joinCode !== code) {
			throw new NotFoundError('That invite code is no longer valid. Ask for the new code.');
		}
		if (trip.status === 'closed') {
			throw new ForbiddenError('This trip has closed. Ask the admin to reopen it before joining.');
		}
		const already = await tx.members.findByTripUser(trip.id, user.id);
		if (already) return already;
		const now = nowIso();
		const member: Member = {
			id: newRowId('me'),
			tripId: trip.id,
			userId: user.id,
			displayName,
			upiId: profile.upiId,
			role: 'member',
			joinedAt: now,
			leftAt: null,
			version: 1,
			createdAt: now,
			updatedAt: now
		};
		try {
			await tx.members.create(member);
		} catch (error) {
			if (isUniqueConflict(error)) {
				throw retryableConflict('You joined from another tab. Reloading…');
			}
			throw error;
		}
		await recordActivity(tx, {
			tripId: trip.id,
			actor: user,
			actorName: displayName,
			action: 'member.join',
			entity: 'member',
			entityId: member.id,
			summary: `${displayName} joined the trip`,
			after: { displayName, role: 'member' }
		});
		return member;
	});

	return { trip: await requireTrip(store, found.id), member: result };
}

async function requireTrip(store: DataStore, tripId: string): Promise<Trip> {
	const trip = await store.trips.get(tripId);
	if (!trip) throw new NotFoundError('That trip no longer exists.');
	return trip;
}

export async function updateTripSettings(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: TripSettingsInput
): Promise<Trip> {
	const access = await loadTripAccess(store, tripId, user);
	assertAdmin(access.member);
	assertOpen(access.trip);

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const updated = await tx.trips.update(tripId, input.version, {
			name: input.name,
			origin: input.origin,
			destination: input.destination,
			startDate: input.startDate,
			endDate: input.endDate,
			timezone: input.timezone,
			cover: input.cover as Trip['cover'],
			description: input.description ?? null
		});
		if (!updated) throw staleConflict('trip');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'trip.update',
			entity: 'trip',
			entityId: tripId,
			summary: `Trip settings updated by ${access.member.displayName}`,
			before: {
				name: trip.name,
				origin: trip.origin,
				destination: trip.destination,
				startDate: trip.startDate,
				endDate: trip.endDate,
				timezone: trip.timezone,
				cover: trip.cover,
				description: trip.description
			},
			after: {
				name: updated.name,
				origin: updated.origin,
				destination: updated.destination,
				startDate: updated.startDate,
				endDate: updated.endDate,
				timezone: updated.timezone,
				cover: updated.cover,
				description: updated.description
			}
		});
		return updated;
	});
}

export async function closeTrip(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	expectedVersion: number
): Promise<Trip> {
	const access = await loadTripAccess(store, tripId, user);
	assertAdmin(access.member);
	assertOpen(access.trip);

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const members = await tx.members.listByTrip(tripId);
		const expenses = await tx.expenses.listByTrip(tripId);
		const analysis = buildAnalysis(trip, members, expenses, { useSnapshot: false });
		const snapshot = createSnapshot(trip, analysis, nowIso());
		const code = await freshJoinCode(tx);
		const updated = await tx.trips.update(tripId, expectedVersion, {
			status: 'closed',
			closedAt: nowIso(),
			settlement: snapshot,
			joinCode: code
		});
		if (!updated) throw staleConflict('trip');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'trip.close',
			entity: 'trip',
			entityId: tripId,
			summary: `Trip closed by ${access.member.displayName}: ${snapshot.transfers.length} payment${
				snapshot.transfers.length === 1 ? '' : 's'
			} settle ${snapshot.rawDebtEdges} raw debts`,
			after: {
				total: snapshot.total,
				transfers: snapshot.transfers.length,
				rawDebtEdges: snapshot.rawDebtEdges,
				expenseCount: snapshot.expenseCount
			}
		});
		return updated;
	});
}

export async function reopenTrip(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	expectedVersion: number
): Promise<Trip> {
	const access = await loadTripAccess(store, tripId, user);
	assertAdmin(access.member);

	return mutateTrip(store, tripId, async (tx, trip) => {
		if (trip.status !== 'closed') {
			throw new ConflictError('This trip is already open.');
		}
		const updated = await tx.trips.update(tripId, expectedVersion, {
			status: 'active',
			closedAt: null,
			settlement: null
		});
		if (!updated) throw staleConflict('trip');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'trip.reopen',
			entity: 'trip',
			entityId: tripId,
			summary: `Trip reopened by ${access.member.displayName}; settlement snapshot cleared`,
			before: trip.settlement
				? { closed: true, transfers: trip.settlement.transfers.length }
				: undefined,
			after: { status: 'active' }
		});
		return updated;
	});
}

export async function regenerateJoinCode(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	expectedVersion: number
): Promise<Trip> {
	const access = await loadTripAccess(store, tripId, user);
	assertAdmin(access.member);

	return mutateTrip(store, tripId, async (tx, trip) => {
		const code = await freshJoinCode(tx);
		const updated = await tx.trips.update(tripId, expectedVersion, { joinCode: code });
		if (!updated) throw staleConflict('trip');
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'trip.code',
			entity: 'trip',
			entityId: tripId,
			summary: `${access.member.displayName} regenerated the invite code`,
			before: { joinCode: trip.joinCode },
			after: { joinCode: code }
		});
		return updated;
	});
}

/** Used by the demo-clone service and seed scripts. */
export async function createInitialStops(
	store: DataStore,
	trip: Trip,
	now = nowIso()
): Promise<[Stop, Stop]> {
	const [originPosition, destinationPosition] = initialPositions();
	const origin: Stop = {
		id: newRowId('st'),
		tripId: trip.id,
		name: trip.origin,
		position: originPosition,
		arriveAt: null,
		departAt: null,
		stayMinutes: null,
		notes: null,
		modeToNext: null,
		version: 1,
		createdAt: now,
		updatedAt: now
	};
	const destination: Stop = {
		...origin,
		id: newRowId('st'),
		name: trip.destination,
		position: destinationPosition
	};
	await store.stops.create(origin);
	await store.stops.create(destination);
	return [origin, destination];
}

export function tripDateWindow(timezone: string, now = new Date()): { start: string; end: string } {
	const start = todayInTimeZone(timezone, now);
	return { start, end: addDays(start, 5) };
}
