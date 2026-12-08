import {
	addDays,
	dateOnlyToUTCDate,
	diffLocalMinutes,
	localDateTimeToUtc,
	nowIso,
	todayInTimeZone
} from '#lib/domain/dates';
import { stableHash } from '#lib/domain/money';
import { initialPositions } from '#lib/domain/route';
import type { Activity, ActivityAction, Expense, Member, Stop, Trip } from '#lib/domain/types';
import { EXPENSES, MEMBERS, STOPS, TRIP } from '#lib/domain/test-fixtures';
import type { SessionUser } from '#lib/server/auth';
import { ConflictError, isUniqueConflict } from '#lib/server/errors';
import { generateJoinCode, newRowId } from '#lib/server/ids';
import type { DataStore } from '#lib/server/repositories/types';

export interface DemoResult {
	trip: Trip;
	member: Member;
}

function shiftDate(fixtureDate: string, demoStart: string): string {
	const fixtureStart = TRIP.startDate;
	const offset = Math.round(
		(dateOnlyToUTCDate(fixtureDate).getTime() - dateOnlyToUTCDate(fixtureStart).getTime()) /
			86_400_000
	);
	return addDays(demoStart, offset);
}

function shiftLocal(value: string, demoStart: string): string {
	const date = value.slice(0, 10);
	const time = value.slice(11, 16);
	return `${shiftDate(date, demoStart)}T${time}`;
}

function demoActivity(input: {
	tripId: string;
	actorId: string;
	actorName: string;
	action: ActivityAction;
	entity: Activity['entity'];
	entityId: string | null;
	summary: string;
	createdAt: string;
}): Activity {
	return {
		id: newRowId('ac'),
		tripId: input.tripId,
		actorId: input.actorId,
		actorName: input.actorName,
		action: input.action,
		entity: input.entity,
		entityId: input.entityId,
		summary: input.summary,
		beforeJson: null,
		afterJson: null,
		createdAt: input.createdAt
	};
}

/**
 * One-click demo: clone the verified Rajasthan story into a fresh trip owned by
 * the current user. The visitor is "Aman", so they can try admin actions too.
 * All amounts, shares and settlement numbers are the canonical PDF scenario;
 * only the calendar dates move so the demo is always mid-trip.
 */
export async function createDemoTrip(store: DataStore, user: SessionUser): Promise<DemoResult> {
	for (let attempt = 0; attempt < 5; attempt++) {
		try {
			return await store.transaction(async (tx) => {
				const timezone = TRIP.timezone;
				const today = todayInTimeZone(timezone);
				// Keep the demo window around the current date: -2..+2 days.
				const demoStart = addDays(today, -2);
				const demoEnd = addDays(today, 2);
				const now = nowIso();
				const nowLocalTime = new Intl.DateTimeFormat('en-GB', {
					timeZone: timezone,
					hour: '2-digit',
					minute: '2-digit',
					hourCycle: 'h23'
				}).format(new Date());
				const tripId = newRowId('tr');
				const code = generateJoinCode();
				const nonce = newRowId('dm');

				const memberIdMap = new Map<string, string>();
				for (const member of MEMBERS) memberIdMap.set(member.id, newRowId('me'));
				const mapMember = (id: string) => memberIdMap.get(id) ?? id;
				const userFor = (fixtureUserId: string) =>
					fixtureUserId === 'u-aman' ? user.id : `demo-${fixtureUserId.replace(/^u-/, '')}`;

				const trip: Trip = {
					id: tripId,
					name: TRIP.name,
					origin: TRIP.origin,
					destination: TRIP.destination,
					startDate: demoStart,
					endDate: demoEnd,
					baseCurrency: TRIP.baseCurrency,
					timezone,
					joinCode: code,
					status: 'active',
					closedAt: null,
					settlement: null,
					version: 1,
					revision: 1,
					createdBy: user.id,
					isDemo: true,
					cover: TRIP.cover,
					description: TRIP.description,
					clientRequestId: `${nonce}-trip`,
					createdAt: now,
					updatedAt: now
				};
				await tx.trips.create(trip);

				const members: Member[] = MEMBERS.map((source) => {
					const isFirst = source.id === MEMBERS[0].id;
					const joinedAt =
						source.id === 'm-neha'
							? localDateTimeToUtc(addDays(demoStart, 3), nowLocalTime, timezone)
							: `${addDays(demoStart, -11)}T04:30:00.000Z`;
					return {
						id: mapMember(source.id),
						tripId,
						userId: userFor(source.userId),
						displayName: source.displayName,
						upiId: source.upiId,
						role: isFirst ? 'admin' : 'member',
						joinedAt,
						leftAt: null,
						version: 1,
						createdAt: joinedAt,
						updatedAt: joinedAt
					};
				});
				await Promise.all(members.map((member) => tx.members.create(member)));

				const [firstPosition] = initialPositions();
				const stops: Stop[] = STOPS.map((source) => {
					let arriveAt = source.arriveAt ? shiftLocal(source.arriveAt, demoStart) : null;
					let departAt = source.departAt ? shiftLocal(source.departAt, demoStart) : null;
					// Keep the demo inside the -2/+2 day window.
					if (arriveAt && arriveAt.slice(0, 10) > demoEnd)
						arriveAt = `${demoEnd}T${arriveAt.slice(11, 16)}`;
					if (departAt && departAt.slice(0, 10) > demoEnd)
						departAt = `${demoEnd}T${departAt.slice(11, 16)}`;
					const stayMinutes =
						arriveAt && departAt
							? Math.max(0, diffLocalMinutes(arriveAt, departAt))
							: source.stayMinutes;
					return {
						id: newRowId('st'),
						tripId,
						name: source.name,
						position: source.position || firstPosition,
						arriveAt,
						departAt,
						stayMinutes,
						notes: source.notes,
						modeToNext: source.modeToNext,
						version: 1,
						createdAt: now,
						updatedAt: now
					};
				});
				await Promise.all(stops.map((stop) => tx.stops.create(stop)));

				const expenses: Expense[] = EXPENSES.map((source, index) => ({
					id: newRowId('ex'),
					tripId,
					title: source.title,
					amount: source.amount,
					category: source.category,
					expenseDate: shiftDate(source.expenseDate, demoStart),
					payerId: mapMember(source.payerId),
					splitType: source.splitType,
					isFixed: source.isFixed,
					notes: source.notes,
					shares: source.shares.map((share) => ({
						memberId: mapMember(share.memberId),
						amount: share.amount,
						adminOverride: share.adminOverride
					})),
					createdBy: userFor(source.createdBy),
					clientRequestId: `${nonce}-e${index}`,
					version: 1,
					createdAt: `${addDays(demoStart, index)}T12:00:00.000Z`,
					updatedAt: `${addDays(demoStart, index)}T12:00:00.000Z`
				}));
				await Promise.all(expenses.map((expense) => tx.expenses.create(expense)));

				const at = (days: number, hour: number) =>
					`${addDays(demoStart, days)}T${String(hour).padStart(2, '0')}:00:00.000Z`;
				const seeded: Activity[] = [
					demoActivity({
						tripId,
						actorId: user.id,
						actorName: 'Aman',
						action: 'trip.create',
						entity: 'trip',
						entityId: tripId,
						summary: 'Aman created “Rajasthan Trip”',
						createdAt: at(-11, 8)
					}),
					demoActivity({
						tripId,
						actorId: members[1].userId,
						actorName: 'Riya',
						action: 'member.join',
						entity: 'member',
						entityId: members[1].id,
						summary: 'Riya joined the trip',
						createdAt: at(-11, 9)
					}),
					demoActivity({
						tripId,
						actorId: members[2].userId,
						actorName: 'Karan',
						action: 'member.join',
						entity: 'member',
						entityId: members[2].id,
						summary: 'Karan joined the trip',
						createdAt: at(-10, 15)
					}),
					demoActivity({
						tripId,
						actorId: user.id,
						actorName: 'Aman',
						action: 'expense.add',
						entity: 'expense',
						entityId: expenses[0].id,
						summary: 'Aman added “Jaipur hotel (3 nights)” (₹9,000.00)',
						createdAt: at(-9, 12)
					}),
					demoActivity({
						tripId,
						actorId: members[1].userId,
						actorName: 'Riya',
						action: 'expense.add',
						entity: 'expense',
						entityId: expenses[1].id,
						summary: 'Riya added “Dinner at Handi” (₹2,400.00)',
						createdAt: at(1, 20)
					}),
					demoActivity({
						tripId,
						actorId: members[3].userId,
						actorName: 'Neha',
						action: 'member.join',
						entity: 'member',
						entityId: members[3].id,
						summary: 'Neha joined on Day 4, before the scooter ride',
						createdAt: at(3, 4)
					}),
					demoActivity({
						tripId,
						actorId: members[2].userId,
						actorName: 'Karan',
						action: 'expense.add',
						entity: 'expense',
						entityId: expenses[2].id,
						summary: 'Karan added “Scooter rentals” (₹1,200.00)',
						createdAt: at(3, 11)
					}),
					demoActivity({
						tripId,
						actorId: user.id,
						actorName: 'Aman',
						action: 'stop.add',
						entity: 'stop',
						entityId: stops[2].id,
						summary: 'Aman inserted “Ajmer” between Jaipur and Pushkar on Day 3',
						createdAt: at(2, 5)
					})
				];
				for (const entry of seeded) await tx.activity.create(entry);

				return { trip, member: members[0] };
			});
		} catch (error) {
			if (isUniqueConflict(error) && attempt < 4) continue;
			throw error;
		}
	}
	throw new ConflictError('Could not prepare the demo. Please try again.');
}

/** Stable avatar hue for demo members without a profile. */
export function demoAvatarHue(memberId: string): number {
	return stableHash(memberId) % 360;
}
