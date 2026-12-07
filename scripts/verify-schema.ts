/**
 * Read-only schema verification for tripzplit.
 *
 * Usage: npm run verify:db
 *
 * Confirms every table, column and index created by `npm run setup:db` exists
 * and is available. It never mutates the database.
 */
import 'dotenv/config';
import { Client, ColumnStatus, IndexStatus, TablesDB } from 'node-appwrite';

const endpoint = process.env.APPWRITE_ENDPOINT;
const projectId = process.env.APPWRITE_PROJECT_ID;
const databaseId = process.env.APPWRITE_DATABASE_ID ?? 'tripsplit';
const apiKey = process.env.APPWRITE_API_KEY;

if (!endpoint || !projectId || !apiKey) {
	throw new Error('APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID and APPWRITE_API_KEY are required');
}

const expected: Record<string, { columns: string[]; indexes: string[] }> = {
	trips: {
		columns: [
			'name',
			'origin',
			'destination',
			'startDate',
			'endDate',
			'baseCurrency',
			'timezone',
			'joinCode',
			'status',
			'closedAt',
			'settlementJson',
			'version',
			'revision',
			'createdBy',
			'isDemo',
			'cover',
			'description',
			'clientRequestId'
		],
		indexes: ['uniq_join_code', 'uniq_client_request', 'idx_created_by', 'idx_status']
	},
	members: {
		columns: ['tripId', 'userId', 'displayName', 'upiId', 'role', 'joinedAt', 'leftAt', 'version'],
		indexes: ['uniq_trip_user', 'idx_trip_id', 'idx_user_id']
	},
	stops: {
		columns: [
			'tripId',
			'name',
			'position',
			'arriveAt',
			'departAt',
			'stayMinutes',
			'notes',
			'modeToNext',
			'version',
			'deletedAt'
		],
		indexes: ['uniq_trip_position', 'idx_trip_id']
	},
	expenses: {
		columns: [
			'tripId',
			'title',
			'amount',
			'category',
			'expenseDate',
			'payerId',
			'splitType',
			'isFixed',
			'notes',
			'participantIds',
			'shareAmounts',
			'overrideFlags',
			'createdBy',
			'clientRequestId',
			'version',
			'deletedAt'
		],
		indexes: ['uniq_client_request', 'idx_trip_date', 'idx_trip_category', 'idx_trip_id']
	},
	profiles: {
		columns: ['userId', 'displayName', 'email', 'defaultCurrency', 'avatarHue', 'upiId', 'version'],
		indexes: ['uniq_user_id']
	},
	activity: {
		columns: [
			'tripId',
			'actorId',
			'actorName',
			'action',
			'entity',
			'entityId',
			'summary',
			'beforeJson',
			'afterJson',
			'createdAt'
		],
		indexes: ['idx_trip_created', 'idx_entity']
	}
};

const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
const db = new TablesDB(client);

async function main() {
	const problems: string[] = [];
	try {
		await db.get({ databaseId });
		console.log(`[verify] database ${databaseId} exists`);
	} catch (error) {
		throw new Error(`Database ${databaseId} is missing or unreachable: ${String(error)}`, {
			cause: error
		});
	}

	for (const [tableId, spec] of Object.entries(expected)) {
		try {
			await db.getTable({ databaseId, tableId });
		} catch {
			problems.push(`table ${tableId} is missing`);
			continue;
		}

		const columns = await db.listColumns({ databaseId, tableId });
		const columnMap = new Map(columns.columns.map((column) => [column.key, column.status]));
		for (const key of spec.columns) {
			const status = columnMap.get(key);
			if (!status) problems.push(`column ${tableId}.${key} is missing`);
			else if (String(status) !== String(ColumnStatus.Available)) {
				problems.push(`column ${tableId}.${key} is ${status}`);
			}
		}

		const indexes = await db.listIndexes({ databaseId, tableId });
		const indexMap = new Map(indexes.indexes.map((index) => [index.key, index.status]));
		for (const key of spec.indexes) {
			const status = indexMap.get(key);
			if (!status) problems.push(`index ${tableId}.${key} is missing`);
			else if (String(status) !== String(IndexStatus.Available)) {
				problems.push(`index ${tableId}.${key} is ${status}`);
			}
		}
		console.log(
			`[verify] ${tableId}: ${spec.columns.length} columns, ${spec.indexes.length} indexes`
		);
	}

	if (problems.length > 0) {
		console.error('[verify] schema problems:');
		for (const problem of problems) console.error(` - ${problem}`);
		process.exitCode = 1;
		return;
	}
	console.log('[verify] schema is complete');
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
