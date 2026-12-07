import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { signOut } from '#lib/server/auth';
import { clearSessionCookies, readAppwriteSecret } from '#lib/server/session';

export const POST: RequestHandler = async ({ cookies }) => {
	const secret = readAppwriteSecret(cookies);
	if (secret) await signOut(secret);
	clearSessionCookies(cookies);
	redirect(303, '/');
};
