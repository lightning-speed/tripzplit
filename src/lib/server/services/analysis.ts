import { buildAnalysis } from '#lib/domain/analytics';
import type { Activity, Expense, TripAnalysis } from '#lib/domain/types';
import type { SessionUser } from '#lib/server/auth';
import { loadTripAccess, type TripAccess } from './common';
import type { DataStore } from '#lib/server/repositories/types';

export interface AnalysisBundle extends TripAccess {
	expenses: Expense[];
	activity: Activity[];
	analysis: TripAnalysis;
}

/** Read-only bundle used by the analysis tab and by print/export pages. */
export async function getTripAnalysis(
	store: DataStore,
	tripId: string,
	user: SessionUser
): Promise<AnalysisBundle> {
	const access = await loadTripAccess(store, tripId, user);
	const [expenses, activity] = await Promise.all([
		store.expenses.listByTrip(tripId),
		store.activity.listByTrip(tripId, 20)
	]);
	return {
		...access,
		expenses,
		activity,
		analysis: buildAnalysis(access.trip, access.members, expenses)
	};
}
