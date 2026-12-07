import { config as loadDotEnv } from 'dotenv';

/**
 * Server-only configuration. Nothing in this module may be imported into a
 * client component: it contains the Appwrite API key.
 */
export interface ServerConfig {
	endpoint: string;
	projectId: string;
	databaseId: string;
	apiKey: string;
	sessionCookieName: string;
	sessionSecret: string;
	isProduction: boolean;
	appName: string;
	appUrl: string;
}

// Load `.env` for local dev and scripts; real deployments set real env vars.
if (!process.env.APPWRITE_API_KEY) {
	loadDotEnv();
}

export function getServerConfig(): ServerConfig {
	return {
		endpoint: process.env.APPWRITE_ENDPOINT || 'https://sgp.cloud.appwrite.io/v1',
		projectId: process.env.APPWRITE_PROJECT_ID || 'tripzplit',
		databaseId: process.env.APPWRITE_DATABASE_ID || 'tripsplit',
		apiKey: process.env.APPWRITE_API_KEY || '',
		sessionCookieName: process.env.SESSION_COOKIE_NAME || 'tripzplit_session',
		// Signs the small stateless user cookie. Falls back to the API key, which
		// is already server-only; set SESSION_SECRET explicitly in production so
		// rotating the key does not sign everyone out.
		sessionSecret: process.env.SESSION_SECRET || process.env.APPWRITE_API_KEY || '',
		isProduction: process.env.NODE_ENV === 'production',
		appName: process.env.PUBLIC_APP_NAME || 'tripzplit',
		appUrl: (process.env.PUBLIC_APP_URL || '').replace(/\/$/, '')
	};
}

export function isAppwriteConfigured(): boolean {
	const config = getServerConfig();
	return Boolean(config.endpoint && config.projectId && config.apiKey);
}

export function assertAppwriteConfigured(): ServerConfig {
	const config = getServerConfig();
	if (!config.endpoint || !config.projectId || !config.apiKey) {
		throw new Error(
			'Appwrite is not configured. Set APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID and APPWRITE_API_KEY (see .env.example).'
		);
	}
	return config;
}
