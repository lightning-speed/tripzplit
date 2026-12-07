import { Account, Client, TablesDB, Users } from 'node-appwrite';
import { assertAppwriteConfigured, type ServerConfig } from './config';

/**
 * Three kinds of Appwrite clients:
 *  - admin: API key, used for every database read/write on the server;
 *  - session: a user session secret, used only to authenticate a request;
 *  - plain: no credentials, used for sign-in endpoints.
 */
export interface AppwriteClients {
	config: ServerConfig;
	admin: Client;
	tables: TablesDB;
	users: Users;
	account: Account;
}

export function createAdminClients(
	config: ServerConfig = assertAppwriteConfigured()
): AppwriteClients {
	const admin = new Client()
		.setEndpoint(config.endpoint)
		.setProject(config.projectId)
		.setKey(config.apiKey);
	return {
		config,
		admin,
		tables: new TablesDB(admin),
		users: new Users(admin),
		account: new Account(admin)
	};
}

export function createSessionClient(config: ServerConfig, secret: string): Client {
	return new Client().setEndpoint(config.endpoint).setProject(config.projectId).setSession(secret);
}

export function createPlainClient(config: ServerConfig): Client {
	return new Client().setEndpoint(config.endpoint).setProject(config.projectId);
}
