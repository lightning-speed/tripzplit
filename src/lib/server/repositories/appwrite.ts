import { Query, type TablesDB } from 'node-appwrite';
import type { AppwriteClients } from '#lib/server/appwrite';
import { ConflictError, isNotFound, isTransactionConflict } from '#lib/server/errors';
import { DataIntegrityError, validateExpenseShares } from '#lib/domain/balances';
import {
	CATEGORIES,
	TRIP_COVERS,
	type Activity,
	type ActivityAction,
	type Category,
	type Expense,
	type ExpenseShare,
	type Member,
	type Profile,
	type SettlementSnapshot,
	type SplitType,
	type Stop,
	type TravelMode,
	type Trip,
	type TripCover,
	type TripStatus,
	type MemberRole
} from '#lib/domain/types';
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

const PAGE_SIZE = 100;
const MAX_PAGES = 200;

type Row = Record<string, unknown>;

function text(row: Row, key: string): string {
	const value = row[key];
	if (typeof value !== 'string') {
		throw new DataIntegrityError(`Column ${key} is not text in row ${String(row.$id)}`);
	}
	return value;
}

function optionalText(row: Row, key: string): string | null {
	const value = row[key];
	if (value === null || value === undefined) return null;
	if (typeof value !== 'string') {
		throw new DataIntegrityError(`Column ${key} is not text in row ${String(row.$id)}`);
	}
	return value;
}

function integer(row: Row, key: string): number {
	const value = row[key];
	if (!Number.isSafeInteger(value)) {
		throw new DataIntegrityError(`Column ${key} is not an integer in row ${String(row.$id)}`);
	}
	return value as number;
}

function optionalInteger(row: Row, key: string): number | null {
	const value = row[key];
	if (value === null || value === undefined) return null;
	if (!Number.isSafeInteger(value)) {
		throw new DataIntegrityError(`Column ${key} is not an integer in row ${String(row.$id)}`);
	}
	return value as number;
}

function boolean(row: Row, key: string): boolean {
	const value = row[key];
	if (typeof value !== 'boolean') {
		throw new DataIntegrityError(`Column ${key} is not a boolean in row ${String(row.$id)}`);
	}
	return value;
}

function oneOf<T extends string>(row: Row, key: string, allowed: readonly T[]): T {
	const value = text(row, key);
	if (!allowed.includes(value as T)) {
		throw new DataIntegrityError(`Column ${key} has an unknown value in row ${String(row.$id)}`);
	}
	return value as T;
}

function stringArray(row: Row, key: string): string[] {
	const value = row[key];
	if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) {
		throw new DataIntegrityError(`Column ${key} is not a string array in row ${String(row.$id)}`);
	}
	return value as string[];
}

function numberArray(row: Row, key: string): number[] {
	const value = row[key];
	if (!Array.isArray(value) || value.some((item) => !Number.isSafeInteger(item))) {
		throw new DataIntegrityError(`Column ${key} is not an integer array in row ${String(row.$id)}`);
	}
	return value as number[];
}

function booleanArray(row: Row, key: string): boolean[] {
	const value = row[key];
	if (!Array.isArray(value) || value.some((item) => typeof item !== 'boolean')) {
		throw new DataIntegrityError(`Column ${key} is not a boolean array in row ${String(row.$id)}`);
	}
	return value as boolean[];
}

function parseSettlement(raw: unknown, rowId: unknown): SettlementSnapshot | null {
	if (raw === null || raw === undefined || raw === '') return null;
	if (typeof raw !== 'string') {
		throw new DataIntegrityError(`Settlement is not text in trip ${String(rowId)}`);
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object') return null;
		return parsed as SettlementSnapshot;
	} catch {
		// A corrupt snapshot is not fatal: analytics recomputes from expenses
		// and falls back safely, but we keep a server log for the integrity
		// checker to surface.
		console.warn(`[store] trip ${String(rowId)} has invalid settlement JSON`);
		return null;
	}
}

export function mapTrip(row: Row): Trip {
	return {
		id: text(row, '$id'),
		name: text(row, 'name'),
		origin: text(row, 'origin'),
		destination: text(row, 'destination'),
		startDate: text(row, 'startDate'),
		endDate: text(row, 'endDate'),
		baseCurrency: text(row, 'baseCurrency'),
		timezone: text(row, 'timezone'),
		joinCode: text(row, 'joinCode'),
		status: oneOf<TripStatus>(row, 'status', ['active', 'closed']),
		closedAt: optionalText(row, 'closedAt'),
		settlement: parseSettlement(row.settlementJson, row.$id),
		version: integer(row, 'version'),
		revision: integer(row, 'revision'),
		createdBy: text(row, 'createdBy'),
		isDemo: boolean(row, 'isDemo'),
		cover: oneOf<TripCover>(row, 'cover', TRIP_COVERS),
		description: optionalText(row, 'description'),
		clientRequestId: text(row, 'clientRequestId'),
		createdAt: text(row, '$createdAt'),
		updatedAt: text(row, '$updatedAt')
	};
}

function tripData(trip: Trip) {
	return {
		name: trip.name,
		origin: trip.origin,
		destination: trip.destination,
		startDate: trip.startDate,
		endDate: trip.endDate,
		baseCurrency: trip.baseCurrency,
		timezone: trip.timezone,
		joinCode: trip.joinCode,
		status: trip.status,
		closedAt: trip.closedAt,
		settlementJson: trip.settlement ? JSON.stringify(trip.settlement) : null,
		version: trip.version,
		revision: trip.revision,
		createdBy: trip.createdBy,
		isDemo: trip.isDemo,
		cover: trip.cover,
		description: trip.description,
		clientRequestId: trip.clientRequestId
	};
}

export function mapMember(row: Row): Member {
	return {
		id: text(row, '$id'),
		tripId: text(row, 'tripId'),
		userId: text(row, 'userId'),
		displayName: text(row, 'displayName'),
		upiId: optionalText(row, 'upiId'),
		role: oneOf<MemberRole>(row, 'role', ['admin', 'member']),
		joinedAt: text(row, 'joinedAt'),
		leftAt: optionalText(row, 'leftAt'),
		version: integer(row, 'version'),
		createdAt: text(row, '$createdAt'),
		updatedAt: text(row, '$updatedAt')
	};
}

function memberData(member: Member) {
	return {
		tripId: member.tripId,
		userId: member.userId,
		displayName: member.displayName,
		upiId: member.upiId,
		role: member.role,
		joinedAt: member.joinedAt,
		leftAt: member.leftAt,
		version: member.version
	};
}

export function mapStop(row: Row): Stop {
	return {
		id: text(row, '$id'),
		tripId: text(row, 'tripId'),
		name: text(row, 'name'),
		position: text(row, 'position'),
		arriveAt: optionalText(row, 'arriveAt'),
		departAt: optionalText(row, 'departAt'),
		stayMinutes: optionalInteger(row, 'stayMinutes'),
		notes: optionalText(row, 'notes'),
		modeToNext:
			row.modeToNext == null
				? null
				: oneOf<TravelMode>(row, 'modeToNext', ['car', 'bus', 'train', 'flight', 'bike', 'walk']),
		version: integer(row, 'version'),
		createdAt: text(row, '$createdAt'),
		updatedAt: text(row, '$updatedAt')
	};
}

function stopData(stop: Stop) {
	return {
		tripId: stop.tripId,
		name: stop.name,
		position: stop.position,
		arriveAt: stop.arriveAt,
		departAt: stop.departAt,
		stayMinutes: stop.stayMinutes,
		notes: stop.notes,
		modeToNext: stop.modeToNext,
		version: stop.version
	};
}

export function mapExpense(row: Row): Expense {
	const participantIds = stringArray(row, 'participantIds');
	const shareAmounts = numberArray(row, 'shareAmounts');
	const overrideFlags = booleanArray(row, 'overrideFlags');
	if (
		participantIds.length !== shareAmounts.length ||
		participantIds.length !== overrideFlags.length
	) {
		throw new DataIntegrityError(`Expense ${String(row.$id)} has misaligned share arrays`);
	}
	const shares: ExpenseShare[] = participantIds.map((memberId, index) => ({
		memberId,
		amount: shareAmounts[index],
		adminOverride: overrideFlags[index]
	}));
	const expense: Expense = {
		id: text(row, '$id'),
		tripId: text(row, 'tripId'),
		title: text(row, 'title'),
		amount: integer(row, 'amount'),
		category: oneOf<Category>(row, 'category', CATEGORIES),
		expenseDate: text(row, 'expenseDate'),
		payerId: text(row, 'payerId'),
		splitType: oneOf<SplitType>(row, 'splitType', ['equal', 'exact']),
		isFixed: boolean(row, 'isFixed'),
		notes: optionalText(row, 'notes'),
		shares,
		createdBy: text(row, 'createdBy'),
		clientRequestId: text(row, 'clientRequestId'),
		version: integer(row, 'version'),
		createdAt: text(row, '$createdAt'),
		updatedAt: text(row, '$updatedAt')
	};
	// Never let a corrupt row silently influence balances.
	validateExpenseShares(expense);
	return expense;
}

function expenseData(expense: Expense) {
	return {
		tripId: expense.tripId,
		title: expense.title,
		amount: expense.amount,
		category: expense.category,
		expenseDate: expense.expenseDate,
		payerId: expense.payerId,
		splitType: expense.splitType,
		isFixed: expense.isFixed,
		notes: expense.notes,
		participantIds: expense.shares.map((share) => share.memberId),
		shareAmounts: expense.shares.map((share) => share.amount),
		overrideFlags: expense.shares.map((share) => share.adminOverride),
		createdBy: expense.createdBy,
		clientRequestId: expense.clientRequestId,
		version: expense.version
	};
}

export function mapProfile(row: Row): Profile {
	return {
		id: text(row, '$id'),
		userId: text(row, 'userId'),
		displayName: text(row, 'displayName'),
		email: optionalText(row, 'email'),
		defaultCurrency: optionalText(row, 'defaultCurrency'),
		avatarHue: optionalInteger(row, 'avatarHue'),
		upiId: optionalText(row, 'upiId'),
		version: integer(row, 'version'),
		createdAt: text(row, '$createdAt'),
		updatedAt: text(row, '$updatedAt')
	};
}

function profileData(profile: Profile) {
	return {
		userId: profile.userId,
		displayName: profile.displayName,
		email: profile.email,
		defaultCurrency: profile.defaultCurrency,
		avatarHue: profile.avatarHue,
		upiId: profile.upiId,
		version: profile.version
	};
}

export function mapActivity(row: Row): Activity {
	return {
		id: text(row, '$id'),
		tripId: text(row, 'tripId'),
		actorId: text(row, 'actorId'),
		actorName: text(row, 'actorName'),
		action: text(row, 'action') as ActivityAction,
		entity: text(row, 'entity') as Activity['entity'],
		entityId: optionalText(row, 'entityId'),
		summary: text(row, 'summary'),
		beforeJson: optionalText(row, 'beforeJson'),
		afterJson: optionalText(row, 'afterJson'),
		createdAt: text(row, 'createdAt')
	};
}

function activityData(activity: Activity) {
	return {
		tripId: activity.tripId,
		actorId: activity.actorId,
		actorName: activity.actorName,
		action: activity.action,
		entity: activity.entity,
		entityId: activity.entityId,
		summary: activity.summary,
		beforeJson: activity.beforeJson,
		afterJson: activity.afterJson,
		createdAt: activity.createdAt
	};
}

export class AppwriteStore implements DataStore {
	readonly trips: TripRepository;
	readonly members: MemberRepository;
	readonly stops: StopRepository;
	readonly expenses: ExpenseRepository;
	readonly profiles: ProfileRepository;
	readonly activity: ActivityRepository;

	private readonly db: TablesDB;
	private readonly databaseId: string;
	private readonly transactionId: string | null;

	constructor(tables: TablesDB, databaseId: string, transactionId: string | null = null) {
		this.db = tables;
		this.databaseId = databaseId;
		this.transactionId = transactionId;
		this.trips = new AppwriteTripRepository(this);
		this.members = new AppwriteMemberRepository(this);
		this.stops = new AppwriteStopRepository(this);
		this.expenses = new AppwriteExpenseRepository(this);
		this.profiles = new AppwriteProfileRepository(this);
		this.activity = new AppwriteActivityRepository(this);
	}

	async transaction<T>(work: (store: DataStore) => Promise<T>): Promise<T> {
		if (this.transactionId) throw new Error('Nested transactions are not supported');
		const transaction = await this.db.createTransaction({ ttl: 60 });
		const scoped = new AppwriteStore(this.db, this.databaseId, transaction.$id);
		try {
			const result = await work(scoped);
			await this.db.updateTransaction({ transactionId: transaction.$id, commit: true });
			return result;
		} catch (error) {
			try {
				await this.db.updateTransaction({ transactionId: transaction.$id, rollback: true });
			} catch (rollbackError) {
				console.error('[store] rollback failed', rollbackError);
			}
			if (isTransactionConflict(error)) {
				throw new ConflictError('Someone else changed the trip at the same time. Retrying…', true);
			}
			throw error;
		}
	}

	async listAll(tableId: string, queries: string[]): Promise<Row[]> {
		const rows: Row[] = [];
		for (let page = 0; page < MAX_PAGES; page++) {
			const result = await this.db.listRows({
				databaseId: this.databaseId,
				tableId,
				queries: [...queries, Query.limit(PAGE_SIZE), Query.offset(page * PAGE_SIZE)],
				transactionId: this.transactionId ?? undefined
			});
			rows.push(...(result.rows as Row[]));
			if (result.rows.length < PAGE_SIZE) return rows;
		}
		throw new DataIntegrityError(`Too many rows in ${tableId}; pagination limit reached`);
	}

	async getRow(tableId: string, id: string): Promise<Row | null> {
		try {
			return await this.db.getRow({
				databaseId: this.databaseId,
				tableId,
				rowId: id,
				transactionId: this.transactionId ?? undefined
			});
		} catch (error) {
			if (isNotFound(error)) return null;
			throw error;
		}
	}

	async createRow(tableId: string, id: string, data: Record<string, unknown>): Promise<Row> {
		return await this.db.createRow({
			databaseId: this.databaseId,
			tableId,
			rowId: id,
			data,
			transactionId: this.transactionId
		});
	}

	/** CAS update. Inside a transaction the read + blind update is protected by commit conflict detection. */
	async updateRow(
		tableId: string,
		id: string,
		expectedVersion: number,
		data: Record<string, unknown>
	): Promise<Row | null> {
		if (this.transactionId) {
			const current = await this.getRow(tableId, id);
			if (!current) return null;
			if (current.version !== expectedVersion) return null;
			const updated = await this.db.updateRow({
				databaseId: this.databaseId,
				tableId,
				rowId: id,
				data: { ...data, version: expectedVersion + 1 },
				transactionId: this.transactionId
			});
			return updated;
		}
		const result = await this.db.updateRows({
			databaseId: this.databaseId,
			tableId,
			data: { ...data, version: expectedVersion + 1 },
			queries: [Query.equal('$id', id), Query.equal('version', expectedVersion)]
		});
		if (result.total !== 1) return null;
		return result.rows[0];
	}

	async touchRow(tableId: string, id: string, revision: number): Promise<void> {
		if (!this.transactionId) {
			throw new Error('touchRow must run inside a transaction');
		}
		await this.db.updateRow({
			databaseId: this.databaseId,
			tableId,
			rowId: id,
			data: { revision },
			transactionId: this.transactionId
		});
	}

	async findOne(tableId: string, queries: string[]): Promise<Row | null> {
		const result = await this.db.listRows({
			databaseId: this.databaseId,
			tableId,
			queries: [...queries, Query.limit(1)],
			transactionId: this.transactionId ?? undefined
		});
		return result.rows[0] ?? null;
	}
}

class AppwriteTripRepository implements TripRepository {
	constructor(private readonly store: AppwriteStore) {}

	async get(id: string): Promise<Trip | null> {
		const row = await this.store.getRow('trips', id);
		return row ? mapTrip(row) : null;
	}

	async getByJoinCode(code: string): Promise<Trip | null> {
		const row = await this.store.findOne('trips', [Query.equal('joinCode', code)]);
		return row ? mapTrip(row) : null;
	}

	async getByClientRequestId(requestId: string): Promise<Trip | null> {
		const row = await this.store.findOne('trips', [Query.equal('clientRequestId', requestId)]);
		return row ? mapTrip(row) : null;
	}

	async listByIds(ids: readonly string[]): Promise<Trip[]> {
		const rows = await Promise.all(ids.map((id) => this.get(id)));
		return rows.filter((trip): trip is Trip => trip !== null);
	}

	async create(trip: Trip): Promise<Trip> {
		const row = await this.store.createRow('trips', trip.id, tripData(trip));
		return mapTrip(row);
	}

	async update(id: string, expectedVersion: number, patch: TripPatch): Promise<Trip | null> {
		const data: Record<string, unknown> = { ...patch };
		if ('settlement' in patch) {
			data.settlementJson = patch.settlement ? JSON.stringify(patch.settlement) : null;
			delete data.settlement;
		}
		const row = await this.store.updateRow('trips', id, expectedVersion, data);
		return row ? mapTrip(row) : null;
	}

	async touch(id: string, revision: number): Promise<void> {
		await this.store.touchRow('trips', id, revision);
	}
}

class AppwriteMemberRepository implements MemberRepository {
	constructor(private readonly store: AppwriteStore) {}

	async get(id: string): Promise<Member | null> {
		const row = await this.store.getRow('members', id);
		return row ? mapMember(row) : null;
	}

	async findByTripUser(tripId: string, userId: string): Promise<Member | null> {
		const row = await this.store.findOne('members', [
			Query.equal('tripId', tripId),
			Query.equal('userId', userId)
		]);
		return row ? mapMember(row) : null;
	}

	async listByTrip(tripId: string): Promise<Member[]> {
		const rows = await this.store.listAll('members', [
			Query.equal('tripId', tripId),
			Query.orderAsc('joinedAt')
		]);
		return rows.map(mapMember);
	}

	async listByUser(userId: string): Promise<Member[]> {
		const rows = await this.store.listAll('members', [
			Query.equal('userId', userId),
			Query.orderDesc('joinedAt')
		]);
		return rows.map(mapMember);
	}

	async create(member: Member): Promise<Member> {
		const row = await this.store.createRow('members', member.id, memberData(member));
		return mapMember(row);
	}

	async update(id: string, expectedVersion: number, patch: MemberPatch): Promise<Member | null> {
		const row = await this.store.updateRow('members', id, expectedVersion, patch);
		return row ? mapMember(row) : null;
	}
}

class AppwriteStopRepository implements StopRepository {
	constructor(private readonly store: AppwriteStore) {}

	async get(id: string): Promise<Stop | null> {
		const row = await this.store.getRow('stops', id);
		return row ? mapStop(row) : null;
	}

	async listByTrip(tripId: string): Promise<Stop[]> {
		const rows = await this.store.listAll('stops', [
			Query.equal('tripId', tripId),
			Query.isNull('deletedAt'),
			Query.orderAsc('position')
		]);
		return rows.map(mapStop);
	}

	async create(stop: Stop): Promise<Stop> {
		const row = await this.store.createRow('stops', stop.id, stopData(stop));
		return mapStop(row);
	}

	async update(id: string, expectedVersion: number, patch: StopPatch): Promise<Stop | null> {
		const data: Record<string, unknown> = { ...patch };
		const row = await this.store.updateRow('stops', id, expectedVersion, data);
		return row ? mapStop(row) : null;
	}

	async softDelete(id: string, expectedVersion: number, deletedAt: string): Promise<boolean> {
		const row = await this.store.updateRow('stops', id, expectedVersion, { deletedAt });
		return row !== null;
	}
}

class AppwriteExpenseRepository implements ExpenseRepository {
	constructor(private readonly store: AppwriteStore) {}

	async get(id: string): Promise<Expense | null> {
		const row = await this.store.getRow('expenses', id);
		return row ? mapExpense(row) : null;
	}

	async findByClientRequestId(requestId: string): Promise<Expense | null> {
		const row = await this.store.findOne('expenses', [Query.equal('clientRequestId', requestId)]);
		return row ? mapExpense(row) : null;
	}

	async listByTrip(tripId: string): Promise<Expense[]> {
		const rows = await this.store.listAll('expenses', [
			Query.equal('tripId', tripId),
			Query.isNull('deletedAt'),
			Query.orderDesc('expenseDate'),
			Query.orderDesc('$createdAt')
		]);
		return rows.map(mapExpense);
	}

	async create(expense: Expense): Promise<Expense> {
		const row = await this.store.createRow('expenses', expense.id, expenseData(expense));
		return mapExpense(row);
	}

	async update(id: string, expectedVersion: number, patch: ExpensePatch): Promise<Expense | null> {
		const data: Record<string, unknown> = { ...patch };
		if ('shares' in patch && patch.shares) {
			data.participantIds = patch.shares.map((share) => share.memberId);
			data.shareAmounts = patch.shares.map((share) => share.amount);
			data.overrideFlags = patch.shares.map((share) => share.adminOverride);
			delete data.shares;
		}
		const row = await this.store.updateRow('expenses', id, expectedVersion, data);
		return row ? mapExpense(row) : null;
	}

	async softDelete(id: string, expectedVersion: number, deletedAt: string): Promise<boolean> {
		const row = await this.store.updateRow('expenses', id, expectedVersion, { deletedAt });
		return row !== null;
	}
}

class AppwriteProfileRepository implements ProfileRepository {
	constructor(private readonly store: AppwriteStore) {}

	async getByUserId(userId: string): Promise<Profile | null> {
		const row = await this.store.findOne('profiles', [Query.equal('userId', userId)]);
		return row ? mapProfile(row) : null;
	}

	async create(profile: Profile): Promise<Profile> {
		const row = await this.store.createRow('profiles', profile.id, profileData(profile));
		return mapProfile(row);
	}

	async update(id: string, expectedVersion: number, patch: ProfilePatch): Promise<Profile | null> {
		const row = await this.store.updateRow('profiles', id, expectedVersion, patch);
		return row ? mapProfile(row) : null;
	}
}

class AppwriteActivityRepository implements ActivityRepository {
	constructor(private readonly store: AppwriteStore) {}

	async listByTrip(tripId: string, limit = 50): Promise<Activity[]> {
		const rows = await this.store.listAll('activity', [
			Query.equal('tripId', tripId),
			Query.orderDesc('createdAt')
		]);
		return rows.slice(0, limit).map(mapActivity);
	}

	async create(activity: Activity): Promise<Activity> {
		const row = await this.store.createRow('activity', activity.id, activityData(activity));
		return mapActivity(row);
	}
}

/** Convenience for scripts and tests that need a one-off store. */
export function createAppwriteStore(clients: AppwriteClients): DataStore {
	return new AppwriteStore(clients.tables, clients.config.databaseId);
}
