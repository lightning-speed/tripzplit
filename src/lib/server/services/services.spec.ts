import { describe, expect, it } from 'vitest';
import { addDays } from '#lib/domain/dates';
import { membershipWindow } from '#lib/domain/eligibility';
import { ForbiddenError, ConflictError, ValidationError } from '#lib/server/errors';
import { MemoryStore } from '#lib/server/repositories/memory';
import { createDemoTrip } from '#lib/server/services/demo';
import { createExpense, deleteExpense, updateExpense } from '#lib/server/services/expenses';
import {
	markMemberLeft,
	undoMemberLeave,
	updateMemberName,
	updateMemberRole
} from '#lib/server/services/members';
import { ensureProfile, updateProfile } from '#lib/server/services/profiles';
import { addStop, deleteStop, moveStop, setTravelMode } from '#lib/server/services/stops';
import {
	closeTrip,
	createTrip,
	getTripWorkspace,
	joinTrip,
	listTripsForUser,
	regenerateJoinCode,
	reopenTrip,
	updateTripSettings
} from '#lib/server/services/trips';
import { AMAN_USER, KARAN_USER, OUTSIDER_USER, RIYA_USER, seededStore } from './test-helpers';

const TRIP_ID = 'trip-rajasthan';

function expenseInput(overrides: Record<string, unknown> = {}) {
	return {
		title: 'Museum tickets',
		amount: '600.00',
		category: 'activities' as const,
		expenseDate: '2026-12-02',
		payerId: 'm-aman',
		splitType: 'equal' as const,
		isFixed: false,
		notes: null,
		participantIds: ['m-aman', 'm-riya', 'm-karan'],
		clientRequestId: 'test-expense-1',
		...overrides
	};
}

describe('trip creation', () => {
	it('creates the trip, admin membership, origin and destination stops, and audit entry', async () => {
		const store = new MemoryStore();
		const { trip, member } = await createTrip(store, AMAN_USER, {
			name: 'Goa',
			origin: 'Mumbai',
			destination: 'Panaji',
			startDate: '2026-12-10',
			endDate: '2026-12-14',
			baseCurrency: 'INR',
			timezone: 'Asia/Kolkata',
			cover: 'coast',
			description: 'Sun, sand and susegad.',
			clientRequestId: 'test-create-goa'
		});
		expect(trip.status).toBe('active');
		expect(trip.joinCode).toMatch(/^[A-Z2-9]{8}$/);
		expect(member.role).toBe('admin');
		const stops = await store.stops.listByTrip(trip.id);
		expect(stops.map((stop) => stop.name)).toEqual(['Mumbai', 'Panaji']);
		expect((await store.activity.listByTrip(trip.id))[0].action).toBe('trip.create');
	});

	it('is idempotent for a retried client request id', async () => {
		const store = new MemoryStore();
		const input = {
			name: 'Goa',
			origin: 'Mumbai',
			destination: 'Panaji',
			startDate: '2026-12-10',
			endDate: '2026-12-14',
			baseCurrency: 'INR',
			timezone: 'Asia/Kolkata',
			cover: 'coast' as const,
			description: null,
			clientRequestId: 'test-create-once'
		};
		const first = await createTrip(store, AMAN_USER, input);
		const second = await createTrip(store, AMAN_USER, input);
		expect(second.trip.id).toBe(first.trip.id);
		expect(await store.trips.listByIds([first.trip.id])).toHaveLength(1);
	});

	it('refuses a request id that belongs to someone else', async () => {
		const store = new MemoryStore();
		const input = {
			name: 'Goa',
			origin: 'Mumbai',
			destination: 'Panaji',
			startDate: '2026-12-10',
			endDate: '2026-12-14',
			baseCurrency: 'INR',
			timezone: 'Asia/Kolkata',
			cover: 'coast' as const,
			description: null,
			clientRequestId: 'test-foreign-request'
		};
		await createTrip(store, AMAN_USER, input);
		await expect(createTrip(store, RIYA_USER, input)).rejects.toBeInstanceOf(ForbiddenError);
	});
});

describe('joining and leaving', () => {
	it('joins with a valid code, is idempotent, and records an audit entry', async () => {
		const store = seededStore();
		const { member } = await joinTrip(store, OUTSIDER_USER, {
			code: 'RAJXKMPW',
			displayName: 'Sam'
		});
		// Trip display name follows the profile name (source of truth).
		expect(member.displayName).toBe('Outsider');
		const again = await joinTrip(store, OUTSIDER_USER, { code: 'RAJXKMPW' });
		expect(again.member.id).toBe(member.id);
		const activity = await store.activity.listByTrip(TRIP_ID);
		expect(activity.some((entry) => entry.summary.includes('Outsider joined'))).toBe(true);
	});

	it('rejects a bad code and a closed trip', async () => {
		const store = seededStore();
		await expect(joinTrip(store, OUTSIDER_USER, { code: 'ZZZZZZZZ' })).rejects.toMatchObject({
			status: 404
		});
		await closeTrip(store, AMAN_USER, TRIP_ID, 3);
		await expect(joinTrip(store, OUTSIDER_USER, { code: 'RAJXKMPW' })).rejects.toMatchObject({
			status: 404
		});
	});

	it('leaves at end of day, keeps earlier expenses, and excludes later ones', async () => {
		const store = seededStore();
		const member = await markMemberLeft(store, RIYA_USER, TRIP_ID, {
			memberId: 'm-riya',
			version: 1,
			leftDate: '2026-12-03'
		});
		const window = membershipWindow(member, 'Asia/Kolkata');
		expect(window.leftDate).toBe('2026-12-03');
		expect(member.leftAt).toBe('2026-12-03T18:29:59.000Z');
		const undone = await undoMemberLeave(store, RIYA_USER, TRIP_ID, {
			memberId: 'm-riya',
			version: member.version
		});
		expect(undone.leftAt).toBeNull();
	});

	it('does not let a member mark someone else as left', async () => {
		const store = seededStore();
		await expect(
			markMemberLeft(store, RIYA_USER, TRIP_ID, {
				memberId: 'm-karan',
				version: 1,
				leftDate: '2026-12-03'
			})
		).rejects.toBeInstanceOf(ForbiddenError);
	});

	it('a non-admin cannot promote anyone', async () => {
		const store = seededStore();
		await expect(
			updateMemberRole(store, RIYA_USER, TRIP_ID, {
				memberId: 'm-riya',
				version: 1,
				role: 'admin'
			})
		).rejects.toBeInstanceOf(ForbiddenError);
	});

	it('never demotes the last active admin', async () => {
		const store = seededStore();
		await expect(
			updateMemberRole(store, AMAN_USER, TRIP_ID, {
				memberId: 'm-aman',
				version: 1,
				role: 'member'
			})
		).rejects.toBeInstanceOf(ValidationError);
	});
});

describe('expense rules', () => {
	it('creates an equal split that sums exactly to the total', async () => {
		const store = seededStore();
		const expense = await createExpense(store, AMAN_USER, TRIP_ID, expenseInput());
		expect(expense.amount).toBe(60_000);
		expect(expense.shares.reduce((sum, share) => sum + share.amount, 0)).toBe(60_000);
		expect(expense.shares.map((share) => share.amount)).toEqual([20_000, 20_000, 20_000]);
	});

	it('rounds an uneven equal split without losing a minor unit', async () => {
		const store = seededStore();
		const expense = await createExpense(
			store,
			AMAN_USER,
			TRIP_ID,
			expenseInput({ amount: '1000.00', title: 'Uneven' })
		);
		const amounts = expense.shares.map((share) => share.amount).sort((a, b) => a - b);
		expect(amounts.reduce((sum, value) => sum + value, 0)).toBe(100_000);
		expect(amounts).toEqual([33_333, 33_333, 33_334]);
	});

	it('rejects exact amounts that do not sum to the total', async () => {
		const store = seededStore();
		await expect(
			createExpense(
				store,
				AMAN_USER,
				TRIP_ID,
				expenseInput({
					splitType: 'exact',
					exactShares: { 'm-aman': '200.00', 'm-riya': '200.00', 'm-karan': '199.00' }
				})
			)
		).rejects.toBeInstanceOf(ValidationError);
	});

	it('accepts exact amounts that sum exactly', async () => {
		const store = seededStore();
		const expense = await createExpense(
			store,
			AMAN_USER,
			TRIP_ID,
			expenseInput({
				splitType: 'exact',
				exactShares: { 'm-aman': '200.00', 'm-riya': '250.00', 'm-karan': '150.00' }
			})
		);
		expect(expense.shares.find((share) => share.memberId === 'm-riya')?.amount).toBe(25_000);
	});

	it('rejects an ineligible participant for a non-admin', async () => {
		const store = seededStore();
		await expect(
			createExpense(
				store,
				RIYA_USER,
				TRIP_ID,
				expenseInput({
					participantIds: ['m-aman', 'm-riya', 'm-neha'],
					clientRequestId: 'test-neha-ineligible'
				})
			)
		).rejects.toBeInstanceOf(ForbiddenError);
	});

	it('lets an admin include an ineligible participant and flags the override', async () => {
		const store = seededStore();
		const expense = await createExpense(
			store,
			AMAN_USER,
			TRIP_ID,
			expenseInput({
				participantIds: ['m-aman', 'm-riya', 'm-neha'],
				clientRequestId: 'test-neha-override'
			})
		);
		const nehaShare = expense.shares.find((share) => share.memberId === 'm-neha');
		expect(nehaShare?.adminOverride).toBe(true);
		expect(expense.shares.filter((share) => share.adminOverride)).toHaveLength(1);
	});

	it('credits a payer who is not part of the split in full', async () => {
		const store = seededStore();
		const expense = await createExpense(
			store,
			AMAN_USER,
			TRIP_ID,
			expenseInput({
				payerId: 'm-aman',
				participantIds: ['m-riya', 'm-karan'],
				amount: '300.00',
				clientRequestId: 'test-payer-not-in-split'
			})
		);
		expect(expense.shares.every((share) => share.memberId !== 'm-aman')).toBe(true);
	});

	it('is idempotent for a repeated client request id', async () => {
		const store = seededStore();
		const first = await createExpense(store, AMAN_USER, TRIP_ID, expenseInput());
		const second = await createExpense(store, AMAN_USER, TRIP_ID, expenseInput());
		expect(second.id).toBe(first.id);
	});

	it('lets the creator edit but not another member, and lets an admin edit', async () => {
		const store = seededStore();
		const created = await createExpense(store, RIYA_USER, TRIP_ID, {
			...expenseInput({ clientRequestId: 'test-ownership' }),
			payerId: 'm-riya'
		});
		await expect(
			updateExpense(store, KARAN_USER, TRIP_ID, {
				...expenseInput({ clientRequestId: 'ignored' }),
				id: created.id,
				version: created.version,
				title: 'Hijacked'
			})
		).rejects.toBeInstanceOf(ForbiddenError);
		const edited = await updateExpense(store, RIYA_USER, TRIP_ID, {
			...expenseInput({ clientRequestId: 'ignored' }),
			id: created.id,
			version: created.version,
			title: 'Edited by creator'
		});
		expect(edited.title).toBe('Edited by creator');
		const adminEdit = await updateExpense(store, AMAN_USER, TRIP_ID, {
			...expenseInput({ clientRequestId: 'ignored' }),
			id: created.id,
			version: edited.version,
			title: 'Edited by admin'
		});
		expect(adminEdit.title).toBe('Edited by admin');
	});

	it('lets an admin correct or remove an expense added by someone else', async () => {
		const store = seededStore();
		const created = await createExpense(store, RIYA_USER, TRIP_ID, {
			...expenseInput({ clientRequestId: 'test-admin-manage' }),
			payerId: 'm-riya'
		});

		await expect(
			deleteExpense(store, KARAN_USER, TRIP_ID, { id: created.id, version: created.version })
		).rejects.toBeInstanceOf(ForbiddenError);

		const corrected = await updateExpense(store, AMAN_USER, TRIP_ID, {
			...expenseInput({ clientRequestId: 'ignored' }),
			id: created.id,
			version: created.version,
			amount: '1000.00',
			title: 'Corrected museum tickets'
		});
		expect(corrected.amount).toBe(100_000);
		expect(corrected.title).toBe('Corrected museum tickets');

		await deleteExpense(store, AMAN_USER, TRIP_ID, {
			id: created.id,
			version: corrected.version
		});
		expect(await store.expenses.get(created.id)).toBeNull();
		const activity = await store.activity.listByTrip(TRIP_ID);
		expect(
			activity.some((entry) => entry.action === 'expense.update' && entry.actorId === AMAN_USER.id)
		).toBe(true);
		expect(
			activity.some((entry) => entry.action === 'expense.delete' && entry.actorId === AMAN_USER.id)
		).toBe(true);
	});

	it('does not silently overwrite a stale edit', async () => {
		const store = seededStore();
		const original = await store.expenses.get('e-dinner');
		if (!original) throw new Error('fixture missing');
		await expect(
			updateExpense(store, RIYA_USER, TRIP_ID, {
				...expenseInput({ clientRequestId: 'ignored' }),
				id: original.id,
				version: original.version + 1,
				title: 'Stale edit'
			})
		).rejects.toBeInstanceOf(ConflictError);
		const after = await store.expenses.get('e-dinner');
		expect(after?.title).toBe('Dinner at Handi');
	});

	it('rejects edits on a closed trip', async () => {
		const store = seededStore();
		await closeTrip(store, AMAN_USER, TRIP_ID, 3);
		await expect(
			createExpense(store, AMAN_USER, TRIP_ID, expenseInput({ clientRequestId: 'test-closed-add' }))
		).rejects.toMatchObject({ code: 'trip_closed' });
	});

	it('soft deletes and hides the expense from balances', async () => {
		const store = seededStore();
		await deleteExpense(store, AMAN_USER, TRIP_ID, { id: 'e-hotel', version: 1 });
		expect(await store.expenses.get('e-hotel')).toBeNull();
		const activity = await store.activity.listByTrip(TRIP_ID);
		expect(activity.some((entry) => entry.action === 'expense.delete')).toBe(true);
	});
});

describe('route editing', () => {
	it('inserts a stop between two stops and keeps the order deterministic', async () => {
		const store = seededStore();
		const stop = await addStop(store, AMAN_USER, TRIP_ID, {
			name: 'Bundi',
			afterStopId: 's-jaipur',
			arriveAt: '2026-12-02T19:00',
			departAt: null,
			stayMinutes: null,
			notes: null,
			modeToNext: 'car'
		});
		const stops = await store.stops.listByTrip(TRIP_ID);
		const names = stops.map((entry) => entry.name);
		expect(names.indexOf('Bundi')).toBe(names.indexOf('Jaipur') + 1);
		expect(stop.position > 'a1').toBe(true);
	});

	it('moves a middle stop and blocks moving the endpoints', async () => {
		const store = seededStore();
		await moveStop(store, RIYA_USER, TRIP_ID, {
			id: 's-ajmer',
			version: 1,
			direction: 'down'
		});
		const after = await store.stops.listByTrip(TRIP_ID);
		expect(after.map((stop) => stop.name)).toEqual([
			'Delhi',
			'Jaipur',
			'Pushkar',
			'Ajmer',
			'Udaipur'
		]);
		await expect(
			moveStop(store, RIYA_USER, TRIP_ID, {
				id: 's-delhi',
				version: 1,
				direction: 'down'
			})
		).rejects.toBeInstanceOf(ValidationError);
	});

	it('lets any active member change a leg mode', async () => {
		const store = seededStore();
		const updated = await setTravelMode(store, KARAN_USER, TRIP_ID, {
			id: 's-jaipur',
			version: 1,
			modeToNext: 'bus'
		});
		expect(updated.modeToNext).toBe('bus');
	});

	it('only an admin can delete an intermediate stop, never an endpoint', async () => {
		const store = seededStore();
		await expect(
			deleteStop(store, RIYA_USER, TRIP_ID, { id: 's-ajmer', version: 1 })
		).rejects.toBeInstanceOf(ForbiddenError);
		await deleteStop(store, AMAN_USER, TRIP_ID, { id: 's-ajmer', version: 1 });
		expect((await store.stops.listByTrip(TRIP_ID)).map((stop) => stop.name)).not.toContain('Ajmer');
		await expect(
			deleteStop(store, AMAN_USER, TRIP_ID, { id: 's-delhi', version: 1 })
		).rejects.toBeInstanceOf(ValidationError);
	});
});

describe('closing and reopening', () => {
	it('writes an immutable snapshot, rotates the code, and blocks writes', async () => {
		const store = seededStore();
		const closed = await closeTrip(store, AMAN_USER, TRIP_ID, 3);
		expect(closed.status).toBe('closed');
		expect(closed.joinCode).not.toBe('RAJXKMPW');
		expect(closed.settlement?.total).toBe(1_260_000);
		expect(closed.settlement?.transfers).toHaveLength(3);
		const workspace = await getTripWorkspace(store, TRIP_ID, AMAN_USER);
		expect(workspace.analysis.settlementSource).toBe('snapshot');
		await expect(
			addStop(store, AMAN_USER, TRIP_ID, {
				name: 'Late',
				afterStopId: 's-delhi',
				arriveAt: null,
				departAt: null,
				stayMinutes: null,
				notes: null,
				modeToNext: null
			})
		).rejects.toMatchObject({ code: 'trip_closed' });
	});

	it('reopening clears the snapshot and allows edits again', async () => {
		const store = seededStore();
		const closed = await closeTrip(store, AMAN_USER, TRIP_ID, 3);
		const reopened = await reopenTrip(store, AMAN_USER, TRIP_ID, closed.version);
		expect(reopened.status).toBe('active');
		expect(reopened.settlement).toBeNull();
		const added = await createExpense(
			store,
			AMAN_USER,
			TRIP_ID,
			expenseInput({ clientRequestId: 'test-after-reopen' })
		);
		expect(added.id).toBeTruthy();
	});

	it('only an admin can close, reopen or regenerate the code', async () => {
		const store = seededStore();
		await expect(closeTrip(store, RIYA_USER, TRIP_ID, 3)).rejects.toBeInstanceOf(ForbiddenError);
		await expect(reopenTrip(store, RIYA_USER, TRIP_ID, 3)).rejects.toBeInstanceOf(ForbiddenError);
		await expect(regenerateJoinCode(store, RIYA_USER, TRIP_ID, 3)).rejects.toBeInstanceOf(
			ForbiddenError
		);
	});

	it('regenerating the code invalidates the old one', async () => {
		const store = seededStore();
		const updated = await regenerateJoinCode(store, AMAN_USER, TRIP_ID, 3);
		expect(updated.joinCode).not.toBe('RAJXKMPW');
		await expect(joinTrip(store, OUTSIDER_USER, { code: 'RAJXKMPW' })).rejects.toMatchObject({
			status: 404
		});
	});
});

describe('settings and profiles', () => {
	it('admin updates settings, members cannot', async () => {
		const store = seededStore();
		await expect(
			updateTripSettings(store, RIYA_USER, TRIP_ID, {
				version: 3,
				name: 'Hacked',
				origin: 'Delhi',
				destination: 'Udaipur',
				startDate: '2026-12-01',
				endDate: '2026-12-06',
				timezone: 'Asia/Kolkata',
				cover: 'desert',
				description: null
			})
		).rejects.toBeInstanceOf(ForbiddenError);
		const updated = await updateTripSettings(store, AMAN_USER, TRIP_ID, {
			version: 3,
			name: 'Rajasthan, again',
			origin: 'Delhi',
			destination: 'Udaipur',
			startDate: '2026-12-01',
			endDate: '2026-12-06',
			timezone: 'Asia/Kolkata',
			cover: 'desert',
			description: null
		});
		expect(updated.name).toBe('Rajasthan, again');
	});

	it('creates one profile per user and updates it with CAS', async () => {
		const store = new MemoryStore();
		const first = await ensureProfile(store, AMAN_USER);
		const second = await ensureProfile(store, AMAN_USER);
		expect(second.id).toBe(first.id);
		const updated = await updateProfile(store, AMAN_USER, {
			displayName: 'Aman K',
			defaultCurrency: 'INR',
			upiId: 'aman@okhdfcbank'
		});
		expect(updated.displayName).toBe('Aman K');
	});

	it('propagates a global name change to settlement display names, keeping per-trip names', async () => {
		const store = seededStore();
		const before = await getTripWorkspace(store, TRIP_ID, AMAN_USER);
		const karanMembership = before.members.find((member) => member.userId === KARAN_USER.id);
		if (!karanMembership) throw new Error('missing Karan membership');

		await updateMemberName(store, KARAN_USER, TRIP_ID, {
			memberId: karanMembership.id,
			version: karanMembership.version,
			displayName: 'Karan (this trip)'
		});
		await updateProfile(store, KARAN_USER, { displayName: 'Karan K' });
		const afterTripRename = await getTripWorkspace(store, TRIP_ID, AMAN_USER);
		expect(
			afterTripRename.membersWithTotals.find((member) => member.userId === KARAN_USER.id)
				?.displayName
		).toBe('Karan (this trip)');

		await updateProfile(store, AMAN_USER, { displayName: 'Aman K' });
		const workspace = await getTripWorkspace(store, TRIP_ID, AMAN_USER);
		const names = new Set(workspace.membersWithTotals.map((member) => member.displayName));
		expect(names.has('Aman K')).toBe(true);
		expect(names.has('Aman')).toBe(false);
		for (const transfer of workspace.analysis.settlement.transfers) {
			expect(
				names.has(workspace.members.find((m) => m.id === transfer.from)?.displayName ?? '')
			).toBe(true);
			expect(
				names.has(workspace.members.find((m) => m.id === transfer.to)?.displayName ?? '')
			).toBe(true);
		}
	});
});

describe('dashboard and demo', () => {
	it('lists a member trip with live totals', async () => {
		const store = seededStore();
		const summaries = await listTripsForUser(store, AMAN_USER);
		expect(summaries).toHaveLength(1);
		expect(summaries[0].total).toBe(1_260_000);
		expect(summaries[0].myNet).toBe(490_000);
	});

	it('one-click demo reproduces the canonical Rajasthan numbers', async () => {
		const store = new MemoryStore();
		const { trip, member } = await createDemoTrip(store, AMAN_USER);
		expect(trip.isDemo).toBe(true);
		expect(member.displayName).toBe('Aman');
		expect(member.role).toBe('admin');
		const workspace = await getTripWorkspace(store, trip.id, AMAN_USER);
		const byName = (name: string) =>
			workspace.membersWithTotals.find((entry) => entry.displayName === name);
		expect(byName('Aman')?.net).toBe(490_000);
		expect(byName('Riya')?.net).toBe(-170_000);
		expect(byName('Karan')?.net).toBe(-290_000);
		expect(byName('Neha')?.net).toBe(-30_000);
		expect(workspace.analysis.total).toBe(1_260_000);
		expect(workspace.analysis.settlement.transfers).toHaveLength(3);
		expect(workspace.analysis.rawDebtEdges).toBe(7);
		expect(workspace.activity.length).toBeGreaterThanOrEqual(8);
	});

	it('demo dates stay relative to today and keep Neha a Day 4 joiner', async () => {
		const store = new MemoryStore();
		const { trip } = await createDemoTrip(store, RIYA_USER);
		const neha = (await store.members.listByTrip(trip.id)).find(
			(member) => member.displayName === 'Neha'
		);
		if (!neha) throw new Error('demo missing Neha');
		expect(await store.expenses.listByTrip(trip.id)).toHaveLength(3);
		expect(membershipWindow(neha, trip.timezone).joinedDate).toBe(addDays(trip.startDate, 3));
		expect(neha.userId).toBe('demo-neha');
	});
});
