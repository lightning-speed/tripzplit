import { endOfDayInstant, nowIso } from '#lib/domain/dates';
import type { Member, Trip } from '#lib/domain/types';
import { activeMembers, isAdmin } from '#lib/domain/eligibility';
import type { SessionUser } from '#lib/server/auth';
import { ConflictError, ForbiddenError, NotFoundError, AppError } from '#lib/server/errors';
import { newRowId } from '#lib/server/ids';
import type { DataStore } from '#lib/server/repositories/types';

export type Actor = SessionUser;

export interface TripAccess {
	trip: Trip;
	member: Member;
	members: Member[];
	isAdmin: boolean;
}

const GUEST_WORDS = [
	'Rover',
	'Voyager',
	'Nomad',
	'Skyline',
	'Phoenix',
	'Pathfinder',
	'Explorer',
	'Rambler',
	'Traverse',
	'Compass',
	'Summit',
	'Wanderer',
	'Treker',
	'Beacon',
	'Drifter',
	'Falcon',
	'Horizon',
	'Pioneer',
	'Aurora',
	'Breeze',
	'Cascade',
	'Alpine',
	'Canyon'
];

export function randomGuestName(): string {
	const word = GUEST_WORDS[Math.floor(Math.random() * GUEST_WORDS.length)];
	const num = Math.floor(10 + Math.random() * 90);
	return `${word}${num}`;
}

export function displayNameFor(user: Actor): string {
	const name = user.name.trim();
	if (name) return name;
	const email = user.email.trim();
	if (email) return email.split('@')[0];
	return randomGuestName();
}

export function assertOpen(trip: Trip): void {
	if (trip.status === 'closed') {
		throw new AppError(409, 'This trip is closed and read-only. Reopen it to make changes.', {
			code: 'trip_closed'
		});
	}
}

export function assertAdmin(member: Member): void {
	if (!isAdmin(member)) {
		throw new ForbiddenError('Only a trip admin can do that.');
	}
}

export async function loadTripAccess(
	store: DataStore,
	tripId: string,
	user: Actor
): Promise<TripAccess> {
	const [trip, members] = await Promise.all([
		store.trips.get(tripId),
		store.members.listByTrip(tripId)
	]);
	if (!trip) throw new NotFoundError('That trip no longer exists.');
	const member = members.find((candidate) => candidate.userId === user.id) ?? null;
	if (!member) {
		throw new ForbiddenError('You are not a member of this trip. Join with the code first.');
	}
	return { trip, member, members, isAdmin: isAdmin(member) };
}

/**
 * Retry a whole transaction when the store reports a commit conflict. The
 * caller's work must be pure with respect to the transaction snapshot; every
 * service below re-reads the rows it needs inside `work`.
 */
export async function withConflictRetry<T>(work: () => Promise<T>, attempts = 3): Promise<T> {
	let lastError: unknown;
	for (let attempt = 0; attempt < attempts; attempt++) {
		try {
			return await work();
		} catch (error) {
			lastError = error;
			if (!(error instanceof ConflictError) || !error.retryable || attempt === attempts - 1) {
				throw error;
			}
			// Short jittered backoff keeps two hot clients from colliding forever.
			const delay = 15 + Math.floor(Math.random() * 35) + attempt * 20;
			await new Promise((resolve) => setTimeout(resolve, delay));
		}
	}
	throw lastError;
}

/**
 * Run a read-modify-write against one trip atomically. Every mutation bumps
 * `trips.revision` in the same commit, so a concurrent close either sees this
 * change or aborts this transaction — never a half-applied settlement.
 */
export async function mutateTrip<T>(
	store: DataStore,
	tripId: string,
	work: (tx: DataStore, trip: Trip) => Promise<T>
): Promise<T> {
	return withConflictRetry(() =>
		store.transaction(async (tx) => {
			const trip = await tx.trips.get(tripId);
			if (!trip) throw new NotFoundError('That trip no longer exists.');
			const result = await work(tx, trip);
			await tx.trips.touch(tripId, trip.revision + 1);
			return result;
		})
	);
}

export function staleConflict(entity: string, detail?: string): ConflictError {
	const base = `This ${entity} was changed by someone else while you were editing. Reload and re-apply your changes.`;
	return new ConflictError(detail ? `${base} ${detail}` : base);
}

export function retryableConflict(message: string): ConflictError {
	return new ConflictError(message, true);
}

export interface ActivityInput {
	tripId: string;
	actor: Actor;
	actorName?: string;
	action: import('#lib/domain/types').ActivityAction;
	entity: import('#lib/domain/types').Activity['entity'];
	entityId?: string | null;
	summary: string;
	before?: unknown;
	after?: unknown;
	createdAt?: string;
}

export async function recordActivity(tx: DataStore, input: ActivityInput): Promise<void> {
	const summary = input.summary.slice(0, 280);
	await tx.activity.create({
		id: newRowId('ac'),
		tripId: input.tripId,
		actorId: input.actor.id,
		actorName: (input.actorName ?? displayNameFor(input.actor)).slice(0, 60),
		action: input.action,
		entity: input.entity,
		entityId: input.entityId ?? null,
		summary,
		beforeJson: input.before === undefined ? null : JSON.stringify(input.before),
		afterJson: input.after === undefined ? null : JSON.stringify(input.after),
		createdAt: input.createdAt ?? nowIso()
	});
}

export function memberIsActive(member: Member): boolean {
	return member.leftAt === null;
}

export function assertActiveMember(member: Member): void {
	if (!memberIsActive(member)) {
		throw new ForbiddenError('You have left this trip. Ask an admin to undo that first.');
	}
}

export function countsAsActiveAdmin(members: readonly Member[]): number {
	return activeMembers(members).filter((member) => member.role === 'admin').length;
}

export function leftAtForDate(date: string, timeZone: string): string {
	return endOfDayInstant(date, timeZone);
}

/** Expose a minimal, serialisable error shape to actions and API routes. */
export function errorPayload(error: unknown): {
	status: number;
	code: string;
	message: string;
	fields?: Record<string, string>;
} {
	if (error instanceof AppError) {
		return {
			status: error.status,
			code: error.code,
			message: error.message,
			fields: error.fields
		};
	}
	return { status: 500, code: 'app_error', message: 'Something went wrong. Please try again.' };
}
