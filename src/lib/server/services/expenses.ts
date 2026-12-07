import { nowIso } from '#lib/domain/dates';
import { ineligibilityReason, isEligible } from '#lib/domain/eligibility';
import { formatMinor, parseAmountToMinor, splitEqual, validateExactSplit } from '#lib/domain/money';
import type { Expense, ExpenseShare, Member, SplitType } from '#lib/domain/types';
import type { Category } from '#lib/domain/types';
import type { SessionUser } from '#lib/server/auth';
import {
	ConflictError,
	ForbiddenError,
	isUniqueConflict,
	NotFoundError,
	ValidationError
} from '#lib/server/errors';
import { newRowId } from '#lib/server/ids';
import type { DataStore } from '#lib/server/repositories/types';
import {
	assertActiveMember,
	assertOpen,
	loadTripAccess,
	mutateTrip,
	recordActivity,
	retryableConflict,
	type TripAccess
} from './common';

export interface ExpenseInput {
	title: string;
	amount: string;
	category?: Category;
	expenseDate: string;
	payerId: string;
	splitType: SplitType;
	isFixed: boolean;
	notes: string | null;
	participantIds: string[];
	exactShares?: Record<string, string>;
}

interface BuiltShares {
	amount: number;
	shares: ExpenseShare[];
	overridden: Member[];
}

function buildShares(
	access: Pick<TripAccess, 'trip' | 'member' | 'isAdmin'>,
	members: readonly Member[],
	input: ExpenseInput,
	seed: string
): BuiltShares {
	let amount: number;
	try {
		amount = parseAmountToMinor(input.amount, access.trip.baseCurrency);
	} catch (error) {
		throw new ValidationError((error as Error).message, { amount: (error as Error).message });
	}
	if (amount <= 0) {
		throw new ValidationError('Enter an amount greater than zero.', { amount: 'Enter an amount' });
	}

	const byId = new Map(members.map((member) => [member.id, member]));
	if (!byId.has(input.payerId)) {
		throw new ValidationError('Choose a payer who is on the trip.', {
			payerId: 'That person is not a member of this trip'
		});
	}
	const participantIds = [...new Set(input.participantIds)];
	if (participantIds.length === 0) {
		throw new ValidationError('Choose at least one person to share this with.', {
			participantIds: 'Choose at least one person'
		});
	}

	const overridden: Member[] = [];
	for (const participantId of participantIds) {
		const member = byId.get(participantId);
		if (!member) {
			throw new ValidationError('One of the selected people is not on this trip.', {
				participantIds: 'Remove people who are not trip members'
			});
		}
		if (!isEligible(member, input.expenseDate, access.trip.timezone)) {
			if (!access.isAdmin) {
				const detail = ineligibilityReason(member, input.expenseDate, access.trip.timezone);
				throw new ForbiddenError(
					`${detail ?? `${member.displayName} was not on the trip on ${input.expenseDate}`}. Only an admin can add them to this expense.`
				);
			}
			overridden.push(member);
		}
	}

	let shares: ExpenseShare[];
	if (input.splitType === 'equal') {
		const split = splitEqual(amount, participantIds, seed);
		shares = [...participantIds]
			.sort((a, b) => a.localeCompare(b))
			.map((memberId) => ({
				memberId,
				amount: split[memberId],
				adminOverride: overridden.some((member) => member.id === memberId)
			}));
	} else {
		const exact = input.exactShares ?? {};
		const parsed: Record<string, number> = {};
		for (const participantId of participantIds) {
			const raw = exact[participantId];
			if (raw === undefined) {
				throw new ValidationError('Enter an exact amount for every selected person.', {
					exactShares: 'Missing an amount'
				});
			}
			try {
				parsed[participantId] = parseAmountToMinor(raw, access.trip.baseCurrency);
			} catch (error) {
				throw new ValidationError((error as Error).message, {
					exactShares: (error as Error).message
				});
			}
		}
		const result = validateExactSplit(amount, parsed);
		if (!result.valid) {
			const remaining = result.remaining;
			throw new ValidationError(
				remaining > 0
					? `Exact amounts are ${formatMinor(remaining, access.trip.baseCurrency)} short of the total.`
					: `Exact amounts exceed the total by ${formatMinor(-remaining, access.trip.baseCurrency)}.`,
				{ exactShares: 'Shares must add up to the expense total' }
			);
		}
		shares = [...participantIds]
			.sort((a, b) => a.localeCompare(b))
			.map((memberId) => ({
				memberId,
				amount: parsed[memberId],
				adminOverride: overridden.some((member) => member.id === memberId)
			}));
	}

	if (shares.length === 0 || shares.some((share) => !Number.isSafeInteger(share.amount))) {
		throw new ValidationError('Could not split that amount. Check the values and try again.');
	}
	return { amount, shares, overridden };
}

function summaryFor(
	action: 'added' | 'updated',
	actorName: string,
	expense: Expense,
	currency: string
): string {
	return `${actorName} ${action} “${expense.title}” (${formatMinor(expense.amount, currency)})`;
}

export async function createExpense(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: ExpenseInput & { clientRequestId: string }
): Promise<Expense> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	assertActiveMember(access.member);

	const existing = await store.expenses.findByClientRequestId(input.clientRequestId);
	if (existing) {
		if (existing.tripId !== tripId) {
			throw new ConflictError('That save request was already used for another trip.');
		}
		return existing;
	}

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const already = await tx.expenses.findByClientRequestId(input.clientRequestId);
		if (already) return already;
		const members = await tx.members.listByTrip(tripId);
		const built = buildShares(access, members, input, input.clientRequestId);
		const now = nowIso();
		const expense: Expense = {
			id: newRowId('ex'),
			tripId,
			title: input.title,
			amount: built.amount,
			category: input.category ?? 'other',
			expenseDate: input.expenseDate,
			payerId: input.payerId,
			splitType: input.splitType,
			isFixed: input.isFixed,
			notes: input.notes,
			shares: built.shares,
			createdBy: user.id,
			clientRequestId: input.clientRequestId,
			version: 1,
			createdAt: now,
			updatedAt: now
		};
		try {
			await tx.expenses.create(expense);
		} catch (error) {
			if (isUniqueConflict(error)) {
				const raced = await tx.expenses.findByClientRequestId(input.clientRequestId);
				if (raced) return raced;
				throw retryableConflict('That expense was saved at the same time. Checking…');
			}
			throw error;
		}
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'expense.add',
			entity: 'expense',
			entityId: expense.id,
			summary: summaryFor('added', access.member.displayName, expense, trip.baseCurrency),
			after: {
				title: expense.title,
				amount: expense.amount,
				expenseDate: expense.expenseDate,
				payerId: expense.payerId,
				shares: built.shares
			}
		});
		return expense;
	});
}

export async function updateExpense(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: ExpenseInput & { id: string; version: number }
): Promise<Expense> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	assertActiveMember(access.member);
	const before = await store.expenses.get(input.id);
	if (!before || before.tripId !== tripId)
		throw new NotFoundError('That expense no longer exists.');
	if (before.createdBy !== user.id && !access.isAdmin) {
		throw new ForbiddenError('Only the person who added this expense or a trip admin can edit it.');
	}

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const current = await tx.expenses.get(input.id);
		if (!current) throw new NotFoundError('That expense was deleted by someone else.');
		const members = await tx.members.listByTrip(tripId);
		const built = buildShares(access, members, input, current.clientRequestId);
		const updated = await tx.expenses.update(input.id, input.version, {
			title: input.title,
			amount: built.amount,
			category: input.category ?? 'other',
			expenseDate: input.expenseDate,
			payerId: input.payerId,
			splitType: input.splitType,
			isFixed: input.isFixed,
			notes: input.notes,
			shares: built.shares
		});
		if (!updated) {
			const latest = await tx.activity.listByTrip(tripId, 20);
			const last = latest.find(
				(entry) => entry.entityId === input.id && entry.action === 'expense.update'
			);
			throw new ConflictError(
				last
					? `${last.actorName} changed this expense a moment ago. Reload to review the latest version, then re-apply your edit.`
					: 'This expense changed while you were editing. Reload to review the latest version, then re-apply.'
			);
		}
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'expense.update',
			entity: 'expense',
			entityId: updated.id,
			summary: summaryFor('updated', access.member.displayName, updated, trip.baseCurrency),
			before: {
				title: current.title,
				amount: current.amount,
				expenseDate: current.expenseDate,
				payerId: current.payerId,
				shares: current.shares
			},
			after: {
				title: updated.title,
				amount: updated.amount,
				expenseDate: updated.expenseDate,
				payerId: updated.payerId,
				shares: updated.shares
			}
		});
		return updated;
	});
}

export async function deleteExpense(
	store: DataStore,
	user: SessionUser,
	tripId: string,
	input: { id: string; version: number }
): Promise<void> {
	const access = await loadTripAccess(store, tripId, user);
	assertOpen(access.trip);
	assertActiveMember(access.member);
	const before = await store.expenses.get(input.id);
	if (!before || before.tripId !== tripId)
		throw new NotFoundError('That expense no longer exists.');
	if (before.createdBy !== user.id && !access.isAdmin) {
		throw new ForbiddenError(
			'Only the person who added this expense or a trip admin can delete it.'
		);
	}

	return mutateTrip(store, tripId, async (tx, trip) => {
		assertOpen(trip);
		const current = await tx.expenses.get(input.id);
		if (!current) throw new NotFoundError('That expense was already deleted.');
		const deleted = await tx.expenses.softDelete(input.id, input.version, nowIso());
		if (!deleted) {
			const latest = await tx.activity.listByTrip(tripId, 20);
			const last = latest.find(
				(entry) => entry.entityId === input.id && entry.action === 'expense.update'
			);
			throw new ConflictError(
				last
					? `${last.actorName} changed this expense a moment ago. Reload before deleting so you do not remove their edit.`
					: 'This expense changed while you were deleting it. Reload and try again.'
			);
		}
		await recordActivity(tx, {
			tripId,
			actor: user,
			actorName: access.member.displayName,
			action: 'expense.delete',
			entity: 'expense',
			entityId: input.id,
			summary: `${access.member.displayName} deleted “${current.title}”`,
			before: {
				title: current.title,
				amount: current.amount,
				expenseDate: current.expenseDate,
				payerId: current.payerId,
				shares: current.shares
			}
		});
	});
}
