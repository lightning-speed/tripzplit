/* eslint-disable @typescript-eslint/require-await -- this test double mirrors async repository signatures */
import { ConflictError } from '#lib/server/errors';
import type { Activity, Expense, Member, Profile, Stop, Trip } from '#lib/domain/types';
import { nowIso } from '#lib/domain/dates';
import type {
	ActivityRepository,
	DataStore,
	ExpensePatch,
	ExpenseRepository,
	MemberPatch,
	MemberRepository,
	ProfilePatch,
	ProfileRepository,
	StopPatch,
	StopRepository,
	TripPatch,
	TripRepository
} from './types';

interface StopRecord {
	stop: Stop;
	deletedAt: string | null;
}

interface ExpenseRecord {
	expense: Expense;
	deletedAt: string | null;
}

interface State {
	trips: Map<string, Trip>;
	members: Map<string, Member>;
	stops: Map<string, StopRecord>;
	expenses: Map<string, ExpenseRecord>;
	profiles: Map<string, Profile>;
	activity: Map<string, Activity>;
}

function emptyState(): State {
	return {
		trips: new Map(),
		members: new Map(),
		stops: new Map(),
		expenses: new Map(),
		profiles: new Map(),
		activity: new Map()
	};
}

function clone<T>(value: T): T {
	return structuredClone(value);
}

/**
 * In-memory implementation used by service tests and local demos. It enforces
 * the same unique keys, soft deletes and CAS semantics as the Appwrite store.
 */
export class MemoryStore implements DataStore {
	private state: State;
	readonly trips: TripRepository;
	readonly members: MemberRepository;
	readonly stops: StopRepository;
	readonly expenses: ExpenseRepository;
	readonly profiles: ProfileRepository;
	readonly activity: ActivityRepository;

	constructor(
		seed: {
			trips?: Trip[];
			members?: Member[];
			stops?: Stop[];
			expenses?: Expense[];
			profiles?: Profile[];
			activity?: Activity[];
		} = {}
	) {
		this.state = emptyState();
		for (const trip of seed.trips ?? []) this.state.trips.set(trip.id, clone(trip));
		for (const member of seed.members ?? []) this.state.members.set(member.id, clone(member));
		for (const stop of seed.stops ?? [])
			this.state.stops.set(stop.id, { stop: clone(stop), deletedAt: null });
		for (const expense of seed.expenses ?? [])
			this.state.expenses.set(expense.id, { expense: clone(expense), deletedAt: null });
		for (const profile of seed.profiles ?? []) this.state.profiles.set(profile.id, clone(profile));
		for (const entry of seed.activity ?? []) this.state.activity.set(entry.id, clone(entry));
		this.trips = new MemoryTripRepository(this);
		this.members = new MemoryMemberRepository(this);
		this.stops = new MemoryStopRepository(this);
		this.expenses = new MemoryExpenseRepository(this);
		this.profiles = new MemoryProfileRepository(this);
		this.activity = new MemoryActivityRepository(this);
	}

	async transaction<T>(work: (store: DataStore) => Promise<T>): Promise<T> {
		const draft = clone(this.state);
		const scoped = new MemoryStore();
		scoped.state = draft;
		const result = await work(scoped);
		// Commit only after the work resolved without throwing.
		this.state = draft;
		return result;
	}

	// Accessors used by the repository classes below.
	get tripsState() {
		return this.state.trips;
	}
	get membersState() {
		return this.state.members;
	}
	get stopsState() {
		return this.state.stops;
	}
	get expensesState() {
		return this.state.expenses;
	}
	get profilesState() {
		return this.state.profiles;
	}
	get activityState() {
		return this.state.activity;
	}

	touchTrip(id: string, revision: number): void {
		const trip = this.state.trips.get(id);
		if (!trip) throw new Error(`Trip ${id} not found`);
		this.state.trips.set(id, { ...trip, revision, updatedAt: nowIso() });
	}
}

function checkVersion(current: number, expected: number): boolean {
	return current === expected;
}

function unique(condition: boolean, message: string): void {
	if (condition) throw new ConflictError(message);
}

class MemoryTripRepository implements TripRepository {
	constructor(private readonly store: MemoryStore) {}

	async get(id: string): Promise<Trip | null> {
		const trip = this.store.tripsState.get(id);
		return trip ? clone(trip) : null;
	}

	async getByJoinCode(code: string): Promise<Trip | null> {
		for (const trip of this.store.tripsState.values()) {
			if (trip.joinCode === code) return clone(trip);
		}
		return null;
	}

	async getByClientRequestId(requestId: string): Promise<Trip | null> {
		for (const trip of this.store.tripsState.values()) {
			if (trip.clientRequestId === requestId) return clone(trip);
		}
		return null;
	}

	async listByIds(ids: readonly string[]): Promise<Trip[]> {
		return ids
			.map((id) => this.store.tripsState.get(id))
			.filter((trip): trip is Trip => Boolean(trip))
			.map(clone);
	}

	async create(trip: Trip): Promise<Trip> {
		for (const existing of this.store.tripsState.values()) {
			unique(existing.joinCode === trip.joinCode, 'That join code is already in use');
			unique(
				existing.clientRequestId === trip.clientRequestId,
				'That trip has already been created'
			);
		}
		unique(this.store.tripsState.has(trip.id), 'Trip id already exists');
		this.store.tripsState.set(trip.id, clone(trip));
		return clone(trip);
	}

	async update(id: string, expectedVersion: number, patch: TripPatch): Promise<Trip | null> {
		const current = this.store.tripsState.get(id);
		if (!current || !checkVersion(current.version, expectedVersion)) return null;
		const updated: Trip = {
			...current,
			...clone(patch),
			id,
			version: expectedVersion + 1,
			updatedAt: nowIso()
		};
		this.store.tripsState.set(id, updated);
		return clone(updated);
	}

	async touch(id: string, revision: number): Promise<void> {
		this.store.touchTrip(id, revision);
	}
}

class MemoryMemberRepository implements MemberRepository {
	constructor(private readonly store: MemoryStore) {}

	async get(id: string): Promise<Member | null> {
		const member = this.store.membersState.get(id);
		return member ? clone(member) : null;
	}

	async findByTripUser(tripId: string, userId: string): Promise<Member | null> {
		for (const member of this.store.membersState.values()) {
			if (member.tripId === tripId && member.userId === userId) return clone(member);
		}
		return null;
	}

	async listByTrip(tripId: string): Promise<Member[]> {
		return [...this.store.membersState.values()]
			.filter((member) => member.tripId === tripId)
			.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt) || a.id.localeCompare(b.id))
			.map(clone);
	}

	async listByUser(userId: string): Promise<Member[]> {
		return [...this.store.membersState.values()]
			.filter((member) => member.userId === userId)
			.sort((a, b) => b.joinedAt.localeCompare(a.joinedAt) || a.id.localeCompare(b.id))
			.map(clone);
	}

	async create(member: Member): Promise<Member> {
		unique(this.store.membersState.has(member.id), 'Member id already exists');
		for (const existing of this.store.membersState.values()) {
			unique(
				existing.tripId === member.tripId && existing.userId === member.userId,
				'You are already a member of this trip'
			);
		}
		this.store.membersState.set(member.id, clone(member));
		return clone(member);
	}

	async update(id: string, expectedVersion: number, patch: MemberPatch): Promise<Member | null> {
		const current = this.store.membersState.get(id);
		if (!current || !checkVersion(current.version, expectedVersion)) return null;
		const updated: Member = {
			...current,
			...clone(patch),
			id,
			tripId: current.tripId,
			userId: current.userId,
			version: expectedVersion + 1,
			updatedAt: nowIso()
		};
		this.store.membersState.set(id, updated);
		return clone(updated);
	}
}

class MemoryStopRepository implements StopRepository {
	constructor(private readonly store: MemoryStore) {}

	async get(id: string): Promise<Stop | null> {
		const record = this.store.stopsState.get(id);
		return record && !record.deletedAt ? clone(record.stop) : null;
	}

	async listByTrip(tripId: string): Promise<Stop[]> {
		return [...this.store.stopsState.values()]
			.filter((record) => !record.deletedAt && record.stop.tripId === tripId)
			.map((record) => record.stop)
			.sort((a, b) => a.position.localeCompare(b.position) || a.id.localeCompare(b.id))
			.map(clone);
	}

	async create(stop: Stop): Promise<Stop> {
		unique(this.store.stopsState.has(stop.id), 'Stop id already exists');
		for (const record of this.store.stopsState.values()) {
			unique(
				!record.deletedAt &&
					record.stop.tripId === stop.tripId &&
					record.stop.position === stop.position,
				'Two stops cannot share a position'
			);
		}
		this.store.stopsState.set(stop.id, { stop: clone(stop), deletedAt: null });
		return clone(stop);
	}

	async update(id: string, expectedVersion: number, patch: StopPatch): Promise<Stop | null> {
		const record = this.store.stopsState.get(id);
		if (!record || record.deletedAt || !checkVersion(record.stop.version, expectedVersion)) {
			return null;
		}
		if (patch.position !== undefined && patch.position !== record.stop.position) {
			for (const other of this.store.stopsState.values()) {
				unique(
					other.stop.id !== id &&
						!other.deletedAt &&
						other.stop.tripId === record.stop.tripId &&
						other.stop.position === patch.position,
					'Two stops cannot share a position'
				);
			}
		}
		const updated: Stop = {
			...record.stop,
			...clone(patch),
			id,
			tripId: record.stop.tripId,
			version: expectedVersion + 1,
			updatedAt: nowIso()
		};
		this.store.stopsState.set(id, { stop: updated, deletedAt: null });
		return clone(updated);
	}

	async softDelete(id: string, expectedVersion: number, deletedAt: string): Promise<boolean> {
		const record = this.store.stopsState.get(id);
		if (!record || record.deletedAt || !checkVersion(record.stop.version, expectedVersion)) {
			return false;
		}
		this.store.stopsState.set(id, {
			stop: { ...record.stop, version: expectedVersion + 1, updatedAt: nowIso() },
			deletedAt
		});
		return true;
	}
}

class MemoryExpenseRepository implements ExpenseRepository {
	constructor(private readonly store: MemoryStore) {}

	async get(id: string): Promise<Expense | null> {
		const record = this.store.expensesState.get(id);
		return record && !record.deletedAt ? clone(record.expense) : null;
	}

	async findByClientRequestId(requestId: string): Promise<Expense | null> {
		for (const record of this.store.expensesState.values()) {
			if (!record.deletedAt && record.expense.clientRequestId === requestId) {
				return clone(record.expense);
			}
		}
		return null;
	}

	async listByTrip(tripId: string): Promise<Expense[]> {
		return [...this.store.expensesState.values()]
			.filter((record) => !record.deletedAt && record.expense.tripId === tripId)
			.map((record) => record.expense)
			.sort(
				(a, b) =>
					b.expenseDate.localeCompare(a.expenseDate) ||
					b.createdAt.localeCompare(a.createdAt) ||
					a.id.localeCompare(b.id)
			)
			.map(clone);
	}

	async create(expense: Expense): Promise<Expense> {
		unique(this.store.expensesState.has(expense.id), 'Expense id already exists');
		for (const record of this.store.expensesState.values()) {
			unique(
				!record.deletedAt && record.expense.clientRequestId === expense.clientRequestId,
				'That expense has already been saved'
			);
		}
		this.store.expensesState.set(expense.id, { expense: clone(expense), deletedAt: null });
		return clone(expense);
	}

	async update(id: string, expectedVersion: number, patch: ExpensePatch): Promise<Expense | null> {
		const record = this.store.expensesState.get(id);
		if (!record || record.deletedAt || !checkVersion(record.expense.version, expectedVersion)) {
			return null;
		}
		const updated: Expense = {
			...record.expense,
			...clone(patch),
			id,
			tripId: record.expense.tripId,
			version: expectedVersion + 1,
			updatedAt: nowIso()
		};
		this.store.expensesState.set(id, { expense: updated, deletedAt: null });
		return clone(updated);
	}

	async softDelete(id: string, expectedVersion: number, deletedAt: string): Promise<boolean> {
		const record = this.store.expensesState.get(id);
		if (!record || record.deletedAt || !checkVersion(record.expense.version, expectedVersion)) {
			return false;
		}
		this.store.expensesState.set(id, {
			expense: { ...record.expense, version: expectedVersion + 1, updatedAt: nowIso() },
			deletedAt
		});
		return true;
	}
}

class MemoryProfileRepository implements ProfileRepository {
	constructor(private readonly store: MemoryStore) {}

	async getByUserId(userId: string): Promise<Profile | null> {
		for (const profile of this.store.profilesState.values()) {
			if (profile.userId === userId) return clone(profile);
		}
		return null;
	}

	async create(profile: Profile): Promise<Profile> {
		unique(this.store.profilesState.has(profile.id), 'Profile id already exists');
		for (const existing of this.store.profilesState.values()) {
			unique(existing.userId === profile.userId, 'A profile already exists for this user');
		}
		this.store.profilesState.set(profile.id, clone(profile));
		return clone(profile);
	}

	async update(id: string, expectedVersion: number, patch: ProfilePatch): Promise<Profile | null> {
		const current = this.store.profilesState.get(id);
		if (!current || !checkVersion(current.version, expectedVersion)) return null;
		const updated: Profile = {
			...current,
			...clone(patch),
			id,
			userId: current.userId,
			version: expectedVersion + 1,
			updatedAt: nowIso()
		};
		this.store.profilesState.set(id, updated);
		return clone(updated);
	}
}

class MemoryActivityRepository implements ActivityRepository {
	constructor(private readonly store: MemoryStore) {}

	async listByTrip(tripId: string, limit = 50): Promise<Activity[]> {
		return [...this.store.activityState.values()]
			.filter((entry) => entry.tripId === tripId)
			.sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
			.slice(0, limit)
			.map(clone);
	}

	async create(activity: Activity): Promise<Activity> {
		unique(this.store.activityState.has(activity.id), 'Activity id already exists');
		this.store.activityState.set(activity.id, clone(activity));
		return clone(activity);
	}
}
