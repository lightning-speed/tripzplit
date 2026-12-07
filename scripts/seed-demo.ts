/**
 * Create a standalone copy of the verified Rajasthan demo in Appwrite.
 *
 * Usage: npm run seed
 *
 * The normal visitor flow uses POST /demo and clones per visitor. This script
 * is for QA and screenshots: it prints a trip id and join code without needing
 * a browser session.
 */
import 'dotenv/config';
import type { SessionUser } from '#lib/server/auth';
import { createDemoTrip } from '#lib/server/services/demo';
import { getStore } from '#lib/server/store';

const user: SessionUser = {
	id: 'seed-demo-user',
	email: '',
	name: 'Aman',
	isGuest: true,
	emailVerified: false
};

async function main() {
	const { trip } = await createDemoTrip(getStore(), user);
	console.log(`[seed] demo trip ${trip.id} created`);
	console.log(`[seed] join code ${trip.joinCode}`);
	console.log(`[seed] open http://localhost:5173/app/${trip.id}`);
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
