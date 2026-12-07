import { getServerConfig } from './config';
import { AppError } from './errors';

/**
 * Appwrite Cloud returns an empty `secret` in the JSON body of session
 * endpoints. The real session value is delivered in the `x-fallback-cookies`
 * header (the same value the browser SDK would store as a cookie), so the
 * server SDK has to read it from there.
 *
 * Reference: docs/products/auth/server-side-rendering — the session secret is
 * placed in a cookie, not trusted from the response body.
 */
interface SessionPayload {
	userId?: string;
	secret?: string;
	type?: string;
	message?: string;
}

class SessionRequestError extends Error {
	readonly code: number;
	readonly type: string;

	constructor(status: number, type: string, message: string) {
		super(message);
		this.name = 'SessionRequestError';
		this.code = status;
		this.type = type;
	}
}

function readFallbackSecret(header: string | null, projectId: string): string {
	if (!header) return '';
	try {
		const jar = JSON.parse(header) as Record<string, unknown>;
		const value = jar[`a_session_${projectId}`];
		return typeof value === 'string' ? value : '';
	} catch {
		return '';
	}
}

/**
 * Create an Appwrite session with the plain (unauthenticated) REST API.
 * Returns the secret that must be fed to `client.setSession()`.
 */
export async function createAppwriteSession(
	path: '/account/sessions/email' | '/account/sessions/anonymous',
	body: Record<string, unknown> = {}
): Promise<{ secret: string; userId: string }> {
	const config = getServerConfig();
	let response: Response;
	try {
		response = await fetch(`${config.endpoint}${path}`, {
			method: 'POST',
			headers: {
				'content-type': 'application/json',
				'x-appwrite-project': config.projectId
			},
			body: JSON.stringify(body)
		});
	} catch (error) {
		console.error('[auth] session request failed', error);
		throw new AppError(502, 'Could not reach the sign-in service. Please try again.');
	}

	const payload = (await response.json().catch(() => ({}))) as SessionPayload;

	if (!response.ok) {
		throw new SessionRequestError(
			response.status,
			payload.type ?? 'general_error',
			payload.message ?? 'Could not start a session.'
		);
	}

	const secret =
		readFallbackSecret(response.headers.get('x-fallback-cookies'), config.projectId) ||
		payload.secret ||
		'';

	if (!secret) {
		console.error('[auth] Appwrite returned a session without a usable secret');
		throw new AppError(502, 'Could not start a secure session. Please try again.');
	}

	return { secret, userId: payload.userId ?? '' };
}
