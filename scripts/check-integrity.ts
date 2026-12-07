/**
 * Read-only data integrity check for tripzplit.
 *
 * Usage: npm run check:data
 *
 * Verifies the two money invariants against live Appwrite data:
 *   - every expense's shares sum exactly to its amount
 *   - every trip's net balances sum to zero and closed-trip transfers settle
 */
import 'dotenv/config';
import { Client, Query, TablesDB } from 'node-appwrite';
import {
	assertBalancesSumToZero,
	computeLedger,
	validateExpenseShares
} from '#lib/domain/balances';
import { validateSettlement } from '#lib/domain/settlement';
import { getStore } from '#lib/server/store';

const endpoint = process.env.APPWRITE_ENDPOINT;
const projectId = process.env.APPWRITE_PROJECT_ID;
const databaseId = process.env.APPWRITE_DATABASE_ID ?? 'tripsplit';
const apiKey = process.env.APPWRITE_API_KEY;

if (!endpoint || !projectId || !apiKey) {
	throw new Error('APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID and APPWRITE_API_KEY are required');
}

const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
const db = new TablesDB(client);
const PAGE_SIZE = 100;

async function listTripIds(): Promise<string[]> {
	const ids: string[] = [];
	for (let page = 0; ; page += 1) {
		const result = await db.listRows({
			databaseId,
			tableId: 'trips',
			queries: [Query.limit(PAGE_SIZE), Query.offset(page * PAGE_SIZE)]
		});
		ids.push(...result.rows.map((row) => String(row.$id)));
		if (result.rows.length < PAGE_SIZE) return ids;
	}
}

async function main() {
	const store = getStore();
	const ids = await listTripIds();
	const problems: string[] = [];
	console.log(`[integrity] checking ${ids.length} trips`);

	for (const tripId of ids) {
		try {
			const trip = await store.trips.get(tripId);
			if (!trip) {
				problems.push(`trip ${tripId} could not be read`);
				continue;
			}
			const [expenses, members] = await Promise.all([
				store.expenses.listByTrip(tripId),
				store.members.listByTrip(tripId)
			]);
			for (const expense of expenses) validateExpenseShares(expense);
			const ledger = computeLedger(
				expenses,
				members.map((member) => member.id)
			);
			assertBalancesSumToZero(ledger.balances);

			if (trip.status === 'closed') {
				if (!trip.settlement) {
					problems.push(`closed trip ${tripId} has no settlement snapshot`);
				} else {
					if (trip.settlement.expenseCount !== expenses.length) {
						problems.push(
							`closed trip ${tripId}: snapshot has ${trip.settlement.expenseCount} expenses, live data has ${expenses.length}`
						);
					}
					validateSettlement(ledger.balances, trip.settlement.transfers);
				}
			}
			console.log(
				`[integrity] ${tripId}: ${expenses.length} expenses, balances sum to zero${trip.status === 'closed' ? ', settlement settles' : ''}`
			);
		} catch (error) {
			problems.push(`trip ${tripId}: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	if (problems.length > 0) {
		console.error('[integrity] problems:');
		for (const problem of problems) console.error(` - ${problem}`);
		process.exitCode = 1;
		return;
	}
	console.log('[integrity] all trip ledgers are consistent');
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
