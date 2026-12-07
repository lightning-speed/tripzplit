/**
 * Idempotent Appwrite schema setup for tripzplit.
 *
 * Usage: npm run setup:db
 *
 * The script only adds what is missing. It never deletes a table, column or
 * index, so it is safe to run against an existing deployment.
 */
import 'dotenv/config';
import {
	Client,
	TablesDB,
	ColumnStatus,
	IndexStatus,
	OrderBy,
	TablesDBIndexType,
	type Models
} from 'node-appwrite';

const endpoint = process.env.APPWRITE_ENDPOINT;
const projectId = process.env.APPWRITE_PROJECT_ID;
const databaseId = process.env.APPWRITE_DATABASE_ID ?? 'tripsplit';
const apiKey = process.env.APPWRITE_API_KEY;

if (!endpoint || !projectId || !apiKey) {
	throw new Error('APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID and APPWRITE_API_KEY are required');
}

type ColumnSpec =
	| {
			key: string;
			type: 'varchar';
			size: number;
			required: boolean;
			default?: string;
			array?: boolean;
	  }
	| { key: string; type: 'longtext'; required: boolean }
	| {
			key: string;
			type: 'integer';
			required: boolean;
			default?: number;
			min?: number;
			max?: number;
			array?: boolean;
	  }
	| { key: string; type: 'boolean'; required: boolean; default?: boolean; array?: boolean }
	| { key: string; type: 'datetime'; required: boolean }
	| { key: string; type: 'enum'; elements: string[]; required: boolean; default?: string };

type IndexSpec = {
	key: string;
	type: 'key' | 'unique';
	columns: string[];
	orders?: ('ASC' | 'DESC')[];
};

type TableSpec = {
	id: string;
	name: string;
	columns: ColumnSpec[];
	indexes: IndexSpec[];
};

const tables: TableSpec[] = [
	{
		id: 'trips',
		name: 'Trips',
		columns: [
			{ key: 'name', type: 'varchar', size: 80, required: true },
			{ key: 'origin', type: 'varchar', size: 80, required: true },
			{ key: 'destination', type: 'varchar', size: 80, required: true },
			{ key: 'startDate', type: 'varchar', size: 10, required: true },
			{ key: 'endDate', type: 'varchar', size: 10, required: true },
			{ key: 'baseCurrency', type: 'varchar', size: 3, required: true },
			{ key: 'timezone', type: 'varchar', size: 64, required: true },
			{ key: 'joinCode', type: 'varchar', size: 8, required: true },
			{
				key: 'status',
				type: 'enum',
				elements: ['active', 'closed'],
				required: true,
				default: 'active'
			},
			{ key: 'closedAt', type: 'datetime', required: false },
			{ key: 'settlementJson', type: 'longtext', required: false },
			{ key: 'version', type: 'integer', required: true, min: 1 },
			// Global revision bumped by every trip mutation. Closing the trip
			// reads this inside a transaction, so any concurrent expense/member
			// write conflicts instead of producing a stale settlement snapshot.
			{ key: 'revision', type: 'integer', required: true, min: 1 },
			{ key: 'createdBy', type: 'varchar', size: 36, required: true },
			{ key: 'isDemo', type: 'boolean', required: true, default: false },
			{ key: 'cover', type: 'varchar', size: 20, required: true, default: 'compass' },
			{ key: 'description', type: 'varchar', size: 280, required: false },
			{ key: 'clientRequestId', type: 'varchar', size: 64, required: true }
		],
		indexes: [
			{ key: 'uniq_join_code', type: 'unique', columns: ['joinCode'] },
			{ key: 'uniq_client_request', type: 'unique', columns: ['clientRequestId'] },
			{ key: 'idx_created_by', type: 'key', columns: ['createdBy'] },
			{ key: 'idx_status', type: 'key', columns: ['status'] }
		]
	},
	{
		id: 'members',
		name: 'Members',
		columns: [
			{ key: 'tripId', type: 'varchar', size: 36, required: true },
			{ key: 'userId', type: 'varchar', size: 36, required: true },
			{ key: 'displayName', type: 'varchar', size: 60, required: true },
			{ key: 'upiId', type: 'varchar', size: 64, required: false },
			{
				key: 'role',
				type: 'enum',
				elements: ['admin', 'member'],
				required: true,
				default: 'member'
			},
			{ key: 'joinedAt', type: 'datetime', required: true },
			{ key: 'leftAt', type: 'datetime', required: false },
			{ key: 'version', type: 'integer', required: true, default: 1, min: 1 }
		],
		indexes: [
			{ key: 'uniq_trip_user', type: 'unique', columns: ['tripId', 'userId'] },
			{ key: 'idx_trip_id', type: 'key', columns: ['tripId'] },
			{ key: 'idx_user_id', type: 'key', columns: ['userId'] }
		]
	},
	{
		id: 'stops',
		name: 'Stops',
		columns: [
			{ key: 'tripId', type: 'varchar', size: 36, required: true },
			{ key: 'name', type: 'varchar', size: 80, required: true },
			{ key: 'position', type: 'varchar', size: 64, required: true },
			{ key: 'arriveAt', type: 'varchar', size: 16, required: false },
			{ key: 'departAt', type: 'varchar', size: 16, required: false },
			{ key: 'stayMinutes', type: 'integer', required: false, min: 0, max: 525600 },
			{ key: 'notes', type: 'varchar', size: 500, required: false },
			{
				key: 'modeToNext',
				type: 'enum',
				elements: ['car', 'bus', 'train', 'flight', 'bike', 'walk'],
				required: false
			},
			{ key: 'version', type: 'integer', required: true, default: 1, min: 1 },
			{ key: 'deletedAt', type: 'datetime', required: false }
		],
		indexes: [
			{ key: 'uniq_trip_position', type: 'unique', columns: ['tripId', 'position'] },
			{ key: 'idx_trip_id', type: 'key', columns: ['tripId'] }
		]
	},
	{
		id: 'expenses',
		name: 'Expenses',
		columns: [
			{ key: 'tripId', type: 'varchar', size: 36, required: true },
			{ key: 'title', type: 'varchar', size: 100, required: true },
			{ key: 'amount', type: 'integer', required: true, min: 1, max: 2_000_000_000 },
			{
				key: 'category',
				type: 'enum',
				elements: ['stay', 'food', 'transport', 'activities', 'shopping', 'other'],
				required: true
			},
			{ key: 'expenseDate', type: 'varchar', size: 10, required: true },
			{ key: 'payerId', type: 'varchar', size: 36, required: true },
			{
				key: 'splitType',
				type: 'enum',
				elements: ['equal', 'exact'],
				required: true,
				default: 'equal'
			},
			{ key: 'isFixed', type: 'boolean', required: true, default: false },
			{ key: 'notes', type: 'varchar', size: 500, required: false },
			{ key: 'participantIds', type: 'varchar', size: 36, required: true, array: true },
			{ key: 'shareAmounts', type: 'integer', required: true, min: 0, array: true },
			{ key: 'overrideFlags', type: 'boolean', required: true, array: true },
			{ key: 'createdBy', type: 'varchar', size: 36, required: true },
			{ key: 'clientRequestId', type: 'varchar', size: 64, required: true },
			{ key: 'version', type: 'integer', required: true, default: 1, min: 1 },
			{ key: 'deletedAt', type: 'datetime', required: false }
		],
		indexes: [
			{ key: 'uniq_client_request', type: 'unique', columns: ['clientRequestId'] },
			{ key: 'idx_trip_date', type: 'key', columns: ['tripId', 'expenseDate'] },
			{ key: 'idx_trip_category', type: 'key', columns: ['tripId', 'category'] },
			{ key: 'idx_trip_id', type: 'key', columns: ['tripId'] }
		]
	},
	{
		id: 'profiles',
		name: 'Profiles',
		columns: [
			{ key: 'userId', type: 'varchar', size: 36, required: true },
			{ key: 'displayName', type: 'varchar', size: 60, required: true },
			{ key: 'email', type: 'varchar', size: 320, required: false },
			{ key: 'defaultCurrency', type: 'varchar', size: 3, required: false },
			{ key: 'avatarHue', type: 'integer', required: false, min: 0, max: 359 },
			{ key: 'upiId', type: 'varchar', size: 64, required: false },
			{ key: 'version', type: 'integer', required: true, min: 1 }
		],
		indexes: [{ key: 'uniq_user_id', type: 'unique', columns: ['userId'] }]
	},
	{
		id: 'activity',
		name: 'Activity',
		columns: [
			{ key: 'tripId', type: 'varchar', size: 36, required: true },
			{ key: 'actorId', type: 'varchar', size: 36, required: true },
			{ key: 'actorName', type: 'varchar', size: 60, required: true },
			{ key: 'action', type: 'varchar', size: 40, required: true },
			{ key: 'entity', type: 'varchar', size: 20, required: true },
			{ key: 'entityId', type: 'varchar', size: 36, required: false },
			{ key: 'summary', type: 'varchar', size: 280, required: true },
			{ key: 'beforeJson', type: 'longtext', required: false },
			{ key: 'afterJson', type: 'longtext', required: false },
			{ key: 'createdAt', type: 'datetime', required: true }
		],
		indexes: [
			{ key: 'idx_trip_created', type: 'key', columns: ['tripId', 'createdAt'] },
			{ key: 'idx_entity', type: 'key', columns: ['entityId'] }
		]
	}
];

const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
const db = new TablesDB(client);

function log(message: string) {
	console.log(`[schema] ${message}`);
}

async function waitForColumn(tableId: string, key: string) {
	for (let attempt = 0; attempt < 60; attempt++) {
		const column = await db.getColumn({ databaseId, tableId, key });
		if (column.status === ColumnStatus.Available) return;
		if (column.status === ColumnStatus.Failed) {
			throw new Error(`Column ${tableId}.${key} failed: ${column.error ?? 'unknown error'}`);
		}
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	throw new Error(`Timed out waiting for column ${tableId}.${key}`);
}

async function waitForIndex(tableId: string, key: string) {
	for (let attempt = 0; attempt < 60; attempt++) {
		const index = await db.getIndex({ databaseId, tableId, key });
		if (String(index.status) === String(IndexStatus.Available)) return;
		if (String(index.status) === String(IndexStatus.Failed)) {
			throw new Error(`Index ${tableId}.${key} failed`);
		}
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	throw new Error(`Timed out waiting for index ${tableId}.${key}`);
}

async function createColumn(tableId: string, spec: ColumnSpec) {
	const common = {
		databaseId,
		tableId,
		key: spec.key,
		required: spec.required
	};
	switch (spec.type) {
		case 'varchar':
			await db.createVarcharColumn({
				...common,
				size: spec.size,
				array: spec.array
			});
			break;
		case 'longtext':
			await db.createLongtextColumn(common);
			break;
		case 'integer':
			await db.createIntegerColumn({
				...common,
				min: spec.min,
				max: spec.max,
				array: spec.array
			});
			break;
		case 'boolean':
			await db.createBooleanColumn({
				...common,
				array: spec.array
			});
			break;
		case 'datetime':
			await db.createDatetimeColumn(common);
			break;
		case 'enum':
			await db.createEnumColumn({
				...common,
				elements: spec.elements
			});
			break;
	}
	await waitForColumn(tableId, spec.key);
	log(`column ${tableId}.${spec.key} ready`);
}

async function ensureTable(spec: TableSpec) {
	let table: Models.Table | null = null;
	try {
		table = await db.getTable({ databaseId, tableId: spec.id });
	} catch (error) {
		if (!isNotFound(error)) throw error;
	}

	if (!table) {
		log(`creating table ${spec.id}`);
		await db.createTable({
			databaseId,
			tableId: spec.id,
			name: spec.name,
			permissions: [],
			rowSecurity: false,
			columns: [],
			indexes: []
		});
	} else {
		log(`table ${spec.id} exists`);
	}

	const existingColumns = new Set(
		(await db.listColumns({ databaseId, tableId: spec.id })).columns.map((column) => column.key)
	);
	for (const column of spec.columns) {
		if (!existingColumns.has(column.key)) {
			await createColumn(spec.id, column);
		}
	}

	const existingIndexes = new Set(
		(await db.listIndexes({ databaseId, tableId: spec.id })).indexes.map((index) => index.key)
	);
	for (const index of spec.indexes) {
		if (!existingIndexes.has(index.key)) {
			log(`creating index ${spec.id}.${index.key}`);
			await db.createIndex({
				databaseId,
				tableId: spec.id,
				key: index.key,
				type: index.type === 'unique' ? TablesDBIndexType.Unique : TablesDBIndexType.Key,
				columns: index.columns,
				orders: index.orders?.map((order) => (order === 'ASC' ? OrderBy.Asc : OrderBy.Desc))
			});
			await waitForIndex(spec.id, index.key);
		}
	}
}

function isNotFound(error: unknown): boolean {
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		(error as { code?: unknown }).code === 404
	);
}

async function main() {
	try {
		await db.get({ databaseId });
		log(`database ${databaseId} exists`);
	} catch (error) {
		if (!isNotFound(error)) throw error;
		log(`creating database ${databaseId}`);
		await db.create({ databaseId, name: 'tripzplit' });
	}

	for (const table of tables) {
		await ensureTable(table);
	}
	log('schema is ready');
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
