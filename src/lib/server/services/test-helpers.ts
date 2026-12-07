import type { SessionUser } from '#lib/server/auth';
import { MemoryStore } from '#lib/server/repositories/memory';
import { AMAN, EXPENSES, KARAN, NEHA, RIYA, STOPS, TRIP } from '#lib/domain/test-fixtures';

export const AMAN_USER: SessionUser = {
	id: 'u-aman',
	email: 'aman@example.com',
	name: 'Aman',
	isGuest: false,
	emailVerified: true
};
export const RIYA_USER: SessionUser = {
	id: 'u-riya',
	email: 'riya@example.com',
	name: 'Riya',
	isGuest: false,
	emailVerified: true
};
export const KARAN_USER: SessionUser = {
	id: 'u-karan',
	email: 'karan@example.com',
	name: 'Karan',
	isGuest: false,
	emailVerified: true
};
export const NEHA_USER: SessionUser = {
	id: 'u-neha',
	email: 'neha@example.com',
	name: 'Neha',
	isGuest: false,
	emailVerified: true
};
export const OUTSIDER_USER: SessionUser = {
	id: 'u-outsider',
	email: 'outsider@example.com',
	name: 'Outsider',
	isGuest: false,
	emailVerified: true
};

export function seededStore(): MemoryStore {
	return new MemoryStore({
		trips: [TRIP],
		members: [AMAN, RIYA, KARAN, NEHA],
		stops: STOPS,
		expenses: EXPENSES
	});
}

export const allUsers = [AMAN_USER, RIYA_USER, KARAN_USER, NEHA_USER];
