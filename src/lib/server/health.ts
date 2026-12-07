import { createAdminClients } from './appwrite';
import { getServerConfig, isAppwriteConfigured } from './config';

export interface HealthCheck {
	ok: boolean;
	latencyMs?: number;
	error?: string;
}

export interface HealthReport {
	status: 'ok' | 'degraded';
	app: string;
	time: string;
	checks: {
		config: HealthCheck;
		database: HealthCheck;
	};
}

async function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			work,
			new Promise<never>((_resolve, reject) => {
				timer = setTimeout(() => reject(new Error(`Appwrite did not respond within ${ms}ms`)), ms);
			})
		]);
	} finally {
		if (timer) clearTimeout(timer);
	}
}

/** Cheap, server-only probe used by /api/health and the settings page. */
export async function checkServiceHealth(): Promise<HealthReport> {
	const config = getServerConfig();
	const configured = isAppwriteConfigured();
	const checks: HealthReport['checks'] = {
		config: {
			ok: configured,
			error: configured ? undefined : 'Appwrite credentials are missing'
		},
		database: { ok: false, error: 'Not checked' }
	};

	if (configured) {
		const started = performance.now();
		try {
			const { tables } = createAdminClients(config);
			await withTimeout(tables.get({ databaseId: config.databaseId }), 5000);
			checks.database = {
				ok: true,
				latencyMs: Math.round(performance.now() - started)
			};
		} catch (error) {
			checks.database = {
				ok: false,
				latencyMs: Math.round(performance.now() - started),
				error: error instanceof Error ? error.message : 'Database check failed'
			};
		}
	}

	return {
		status: checks.config.ok && checks.database.ok ? 'ok' : 'degraded',
		app: config.appName,
		time: new Date().toISOString(),
		checks
	};
}
