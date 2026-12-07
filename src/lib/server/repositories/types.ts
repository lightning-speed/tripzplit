import type { Activity, Expense, Member, Profile, Stop, Trip } from '#lib/domain/types';

/**
 * Storage contracts. Services depend only on these interfaces, so the
 * Appwrite implementation can be replaced with SQL, memory, or another BaaS
 * without touching business logic.
 *
 * Updates are compare-and-swap: `update(id, expectedVersion, patch)` returns
 * the new row, or `null` when the version changed (a concurrent edit).
 */
export type TripPatch = Partial<Omit<Trip, 'id' | 'version' | 'createdAt' | 'updatedAt'>>;
export type MemberPatch = Partial<
	Omit<Member, 'id' | 'tripId' | 'userId' | 'version' | 'createdAt' | 'updatedAt'>
>;
export type StopPatch = Partial<
	Omit<Stop, 'id' | 'tripId' | 'version' | 'createdAt' | 'updatedAt'>
>;
export type ExpensePatch = Partial<
	Omit<Expense, 'id' | 'tripId' | 'version' | 'createdAt' | 'updatedAt'>
>;
export type ProfilePatch = Partial<
	Omit<Profile, 'id' | 'userId' | 'version' | 'createdAt' | 'updatedAt'>
>;

export interface TripRepository {
	get(id: string): Promise<Trip | null>;
	getByJoinCode(code: string): Promise<Trip | null>;
	getByClientRequestId(requestId: string): Promise<Trip | null>;
	listByIds(ids: readonly string[]): Promise<Trip[]>;
	create(trip: Trip): Promise<Trip>;
	update(id: string, expectedVersion: number, patch: TripPatch): Promise<Trip | null>;
	/**
	 * Bump the global revision without touching the user-facing version.
	 * Must be called inside a transaction, alongside the mutation it guards.
	 */
	touch(id: string, revision: number): Promise<void>;
}

export interface MemberRepository {
	get(id: string): Promise<Member | null>;
	findByTripUser(tripId: string, userId: string): Promise<Member | null>;
	listByTrip(tripId: string): Promise<Member[]>;
	listByUser(userId: string): Promise<Member[]>;
	create(member: Member): Promise<Member>;
	update(id: string, expectedVersion: number, patch: MemberPatch): Promise<Member | null>;
}

export interface StopRepository {
	get(id: string): Promise<Stop | null>;
	listByTrip(tripId: string): Promise<Stop[]>;
	create(stop: Stop): Promise<Stop>;
	update(id: string, expectedVersion: number, patch: StopPatch): Promise<Stop | null>;
	softDelete(id: string, expectedVersion: number, deletedAt: string): Promise<boolean>;
}

export interface ExpenseRepository {
	get(id: string): Promise<Expense | null>;
	findByClientRequestId(requestId: string): Promise<Expense | null>;
	listByTrip(tripId: string): Promise<Expense[]>;
	create(expense: Expense): Promise<Expense>;
	update(id: string, expectedVersion: number, patch: ExpensePatch): Promise<Expense | null>;
	softDelete(id: string, expectedVersion: number, deletedAt: string): Promise<boolean>;
}

export interface ProfileRepository {
	getByUserId(userId: string): Promise<Profile | null>;
	create(profile: Profile): Promise<Profile>;
	update(id: string, expectedVersion: number, patch: ProfilePatch): Promise<Profile | null>;
}

export interface ActivityRepository {
	listByTrip(tripId: string, limit?: number): Promise<Activity[]>;
	create(activity: Activity): Promise<Activity>;
}

export interface DataStore {
	readonly trips: TripRepository;
	readonly members: MemberRepository;
	readonly stops: StopRepository;
	readonly expenses: ExpenseRepository;
	readonly profiles: ProfileRepository;
	readonly activity: ActivityRepository;
	/**
	 * Run work atomically. Implementations must roll back on any thrown error
	 * and surface commit conflicts as a retryable ConflictError.
	 */
	transaction<T>(work: (store: DataStore) => Promise<T>): Promise<T>;
}
