import { Account, ID, type Models } from 'node-appwrite';
import { createAdminClients, createPlainClient, createSessionClient } from './appwrite';
import { createAppwriteSession } from './appwrite-session';
import { getServerConfig } from './config';
import { AppError, UnauthorizedError, toAppError } from './errors';
import { randomGuestName } from './services/common';

export interface SessionUser {
	id: string;
	email: string;
	name: string;
	isGuest: boolean;
	emailVerified: boolean;
}

export interface CreatedSession {
	secret: string;
	user: SessionUser;
}

export function toSessionUser(user: Models.User): SessionUser {
	return {
		id: user.$id,
		email: user.email ?? '',
		name: user.name ?? '',
		isGuest: !user.email,
		emailVerified: Boolean(user.emailVerification)
	};
}

function accountFor(secret?: string): Account {
	const config = getServerConfig();
	const client = secret ? createSessionClient(config, secret) : createPlainClient(config);
	return new Account(client);
}

/** Validate a session cookie against Appwrite. Returns null when expired. */
export async function getSessionUser(secret: string): Promise<SessionUser | null> {
	try {
		const user = await accountFor(secret).get();
		return toSessionUser(user);
	} catch (error) {
		const status = (error as { code?: number }).code;
		if (status === 401 || status === 404) return null;
		throw toAppError(error, 'auth.getSessionUser');
	}
}

export async function signInWithEmail(email: string, password: string): Promise<CreatedSession> {
	try {
		const session = await createAppwriteSession('/account/sessions/email', { email, password });
		const user = await getSessionUser(session.secret);
		if (!user) throw new UnauthorizedError();
		return { secret: session.secret, user };
	} catch (error) {
		const status = (error as { code?: number }).code;
		if (status === 401) {
			throw new UnauthorizedError('Email or password is incorrect.');
		}
		throw toAppError(error, 'auth.signIn');
	}
}

export async function startGuestSession(): Promise<CreatedSession> {
	try {
		const session = await createAppwriteSession('/account/sessions/anonymous');
		let user: SessionUser | null = null;
		for (let attempt = 0; attempt < 3; attempt++) {
			user = await getSessionUser(session.secret);
			if (user) break;
			await new Promise((resolve) => setTimeout(resolve, 60));
		}
		if (!user) {
			user = {
				id: session.userId || `guest_${crypto.randomUUID().slice(0, 8)}`,
				email: '',
				name: randomGuestName(),
				isGuest: true,
				emailVerified: false
			};
		} else if (user.isGuest && !user.name) {
			// Appwrite creates anonymous users without a name. Give them one so
			// the nav bar, activity log and profile all show the same person.
			const name = randomGuestName();
			user = { ...user, name };
			try {
				const { users } = createAdminClients();
				await users.updateName({ userId: user.id, name });
			} catch (error) {
				console.warn('[auth] could not store guest name', error);
			}
		}
		return { secret: session.secret, user };
	} catch (error) {
		const status = (error as { code?: number }).code;
		if (status === 403 || status === 501) {
			throw new AppError(
				503,
				'Guest access is not enabled for this project. Create an account instead.'
			);
		}
		throw toAppError(error, 'auth.guest');
	}
}

export async function signOut(secret: string): Promise<void> {
	try {
		await accountFor(secret).deleteSession({ sessionId: 'current' });
	} catch (error) {
		const status = (error as { code?: number }).code;
		if (status === 401 || status === 404) return;
		console.error('[auth] sign out failed', error);
	}
}

export async function createAccount(input: {
	email: string;
	password: string;
	name: string;
}): Promise<SessionUser> {
	const { users } = createAdminClients();
	return toSessionUser(
		await users.create({
			userId: ID.unique(),
			email: input.email,
			password: input.password,
			name: input.name
		})
	);
}

/** Keep Appwrite's account name aligned with the editable profile name. */
export async function updateAccountName(userId: string, name: string): Promise<void> {
	try {
		const { users } = createAdminClients();
		await users.updateName({ userId, name });
	} catch (error) {
		// The profile write already succeeded; a stale account name only affects
		// future email recoveries, so never fail the user's save for this.
		console.warn('[auth] could not sync account name', error);
	}
}

/** Sign-up: create the account, then immediately start a session. */
export async function signUpWithEmail(input: {
	email: string;
	password: string;
	name: string;
}): Promise<CreatedSession> {
	try {
		const user = await createAccount(input);
		const session = await createAppwriteSession('/account/sessions/email', {
			email: input.email,
			password: input.password
		});
		return { secret: session.secret, user };
	} catch (error) {
		const status = (error as { code?: number }).code;
		if (status === 409) {
			throw new AppError(409, 'An account with that email already exists. Try signing in.');
		}
		if (status === 400) {
			throw new AppError(400, 'That email or password is not accepted. Check and try again.');
		}
		throw toAppError(error, 'auth.signUp');
	}
}
