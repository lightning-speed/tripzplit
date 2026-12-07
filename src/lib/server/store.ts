import { createAdminClients } from './appwrite';
import { AppwriteStore } from './repositories/appwrite';
import type { DataStore } from './repositories/types';

/**
 * One admin-keyed store per server instance. Requests share the HTTP client
 * (connection pooling) but never share mutable request state. Swapping in a
 * SQL implementation only requires changing this factory.
 */
const globalCache = globalThis as typeof globalThis & {
	__tripzplit_store?: DataStore;
};

export function getStore(): DataStore {
	if (globalCache.__tripzplit_store) return globalCache.__tripzplit_store;
	const clients = createAdminClients();
	const store = new AppwriteStore(clients.tables, clients.config.databaseId);
	globalCache.__tripzplit_store = store;
	return store;
}

/** Test seam: replace the store (used only by scripts and tests). */
export function setStoreForTest(store: DataStore | undefined): void {
	globalCache.__tripzplit_store = store;
}
