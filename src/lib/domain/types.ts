/**
 * Domain types shared by the server, the browser and the tests.
 *
 * Money is always an integer in the trip's minor unit (paise, cents, fils…).
 * Dates that describe a calendar day are `YYYY-MM-DD` strings; timestamps are
 * ISO-8601 UTC strings; stop times are local `YYYY-MM-DDTHH:mm` strings.
 */

export type TripStatus = 'active' | 'closed';
export type MemberRole = 'admin' | 'member';
export type Category = 'stay' | 'food' | 'transport' | 'activities' | 'shopping' | 'other';
export type SplitType = 'equal' | 'exact';
export type TravelMode = 'car' | 'bus' | 'train' | 'flight' | 'bike' | 'walk';
export type TripCover = 'compass' | 'mountains' | 'coast' | 'desert' | 'city' | 'forest';

export const CATEGORIES: readonly Category[] = [
	'stay',
	'food',
	'transport',
	'activities',
	'shopping',
	'other'
];

export const CATEGORY_LABELS: Record<Category, string> = {
	stay: 'Stay',
	food: 'Food',
	transport: 'Transport',
	activities: 'Activities',
	shopping: 'Shopping',
	other: 'Other'
};

export const CATEGORY_EMOJI: Record<Category, string> = {
	stay: '🛏️',
	food: '🍛',
	transport: '🚕',
	activities: '🎟️',
	shopping: '🛍️',
	other: '✨'
};

export const TRAVEL_MODES: readonly TravelMode[] = [
	'car',
	'bus',
	'train',
	'flight',
	'bike',
	'walk'
];

export const TRAVEL_MODE_LABELS: Record<TravelMode, string> = {
	car: 'Car / cab',
	bus: 'Bus',
	train: 'Train',
	flight: 'Flight',
	bike: 'Bike',
	walk: 'Walk'
};

export const TRIP_COVERS: readonly TripCover[] = [
	'compass',
	'mountains',
	'coast',
	'desert',
	'city',
	'forest'
];

export const TRIP_COVER_LABELS: Record<TripCover, string> = {
	compass: 'Compass',
	mountains: 'Mountains',
	coast: 'Coast',
	desert: 'Desert',
	city: 'City',
	forest: 'Forest'
};

export interface Trip {
	id: string;
	name: string;
	origin: string;
	destination: string;
	startDate: string;
	endDate: string;
	baseCurrency: string;
	timezone: string;
	joinCode: string;
	status: TripStatus;
	closedAt: string | null;
	settlement: SettlementSnapshot | null;
	version: number;
	/** Global revision bumped by every trip mutation (see closeTrip). */
	revision: number;
	createdBy: string;
	isDemo: boolean;
	cover: TripCover;
	description: string | null;
	clientRequestId: string;
	createdAt: string;
	updatedAt: string;
}

export interface Member {
	id: string;
	tripId: string;
	userId: string;
	displayName: string;
	/** Optional UPI VPA used to build payment links. Free text; never executed. */
	upiId: string | null;
	role: MemberRole;
	joinedAt: string;
	leftAt: string | null;
	version: number;
	createdAt: string;
	updatedAt: string;
}

export interface Stop {
	id: string;
	tripId: string;
	name: string;
	position: string;
	arriveAt: string | null;
	departAt: string | null;
	stayMinutes: number | null;
	notes: string | null;
	modeToNext: TravelMode | null;
	version: number;
	createdAt: string;
	updatedAt: string;
}

export interface ExpenseShare {
	memberId: string;
	/** Integer minor units. */
	amount: number;
	/** True when an admin explicitly included someone outside their window. */
	adminOverride: boolean;
}

export interface Expense {
	id: string;
	tripId: string;
	title: string;
	/** Integer minor units. */
	amount: number;
	category: Category;
	expenseDate: string;
	payerId: string;
	splitType: SplitType;
	isFixed: boolean;
	notes: string | null;
	shares: ExpenseShare[];
	createdBy: string;
	clientRequestId: string;
	version: number;
	createdAt: string;
	updatedAt: string;
}

export interface Profile {
	id: string;
	userId: string;
	displayName: string;
	email: string | null;
	defaultCurrency: string | null;
	avatarHue: number | null;
	upiId: string | null;
	version: number;
	createdAt: string;
	updatedAt: string;
}

export type ActivityAction =
	| 'trip.create'
	| 'trip.update'
	| 'trip.close'
	| 'trip.reopen'
	| 'trip.code'
	| 'trip.demo'
	| 'member.join'
	| 'member.name'
	| 'member.role'
	| 'member.leave'
	| 'member.undo_leave'
	| 'member.upi'
	| 'stop.add'
	| 'stop.update'
	| 'stop.move'
	| 'stop.mode'
	| 'stop.delete'
	| 'expense.add'
	| 'expense.update'
	| 'expense.delete';

/** Append-only audit trail. Feeds the activity feed and proves no silent loss. */
export interface Activity {
	id: string;
	tripId: string;
	actorId: string;
	actorName: string;
	action: ActivityAction;
	entity: 'trip' | 'member' | 'stop' | 'expense';
	entityId: string | null;
	summary: string;
	beforeJson: string | null;
	afterJson: string | null;
	/** App-supplied at write time so seeded history and live history share a shape. */
	createdAt: string;
}

export interface SettlementTransfer {
	from: string;
	to: string;
	/** Integer minor units. */
	amount: number;
}

export interface SettlementSnapshot {
	version: 1;
	computedAt: string;
	expenseCount: number;
	tripVersion: number;
	/** Integer minor units. */
	total: number;
	balances: Record<string, number>;
	transfers: SettlementTransfer[];
	rawDebtEdges: number;
}

export interface MemberTotals {
	memberId: string;
	paid: number;
	consumed: number;
	net: number;
}

export interface CategoryTotal {
	category: Category;
	amount: number;
}

export interface DayTotal {
	date: string;
	amount: number;
}

export interface TripAnalysis {
	total: number;
	perMember: MemberTotals[];
	categories: CategoryTotal[];
	days: DayTotal[];
	rawDebtEdges: number;
	settlement: SettlementSnapshot;
	settlementSource: 'computed' | 'snapshot';
}

export interface MemberWithTotals extends Member {
	paid: number;
	consumed: number;
	net: number;
}
