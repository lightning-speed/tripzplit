import { splitEqual } from './money';
import type { Expense, Member, Stop, Trip } from './types';

export const TRIP: Trip = {
	id: 'trip-rajasthan',
	name: 'Rajasthan Trip',
	origin: 'Delhi',
	destination: 'Udaipur',
	startDate: '2026-12-01',
	endDate: '2026-12-06',
	baseCurrency: 'INR',
	timezone: 'Asia/Kolkata',
	joinCode: 'RAJXKMPW',
	status: 'active',
	closedAt: null,
	settlement: null,
	version: 3,
	revision: 5,
	createdBy: 'u-aman',
	isDemo: true,
	cover: 'desert',
	description: 'Six days across Rajasthan with friends.',
	clientRequestId: 'seed-trip-rajasthan',
	createdAt: '2026-11-20T08:00:00.000Z',
	updatedAt: '2026-12-04T05:00:00.000Z'
};

export const AMAN: Member = {
	id: 'm-aman',
	tripId: TRIP.id,
	userId: 'u-aman',
	displayName: 'Aman',
	upiId: 'aman@okhdfcbank',
	role: 'admin',
	joinedAt: '2026-11-20T00:00:00.000Z',
	leftAt: null,
	version: 1,
	createdAt: '2026-11-20T00:00:00.000Z',
	updatedAt: '2026-11-20T00:00:00.000Z'
};

export const RIYA: Member = {
	id: 'm-riya',
	tripId: TRIP.id,
	userId: 'u-riya',
	displayName: 'Riya',
	upiId: 'riya@okicici',
	role: 'member',
	joinedAt: '2026-11-20T00:00:00.000Z',
	leftAt: null,
	version: 1,
	createdAt: '2026-11-20T00:00:00.000Z',
	updatedAt: '2026-11-20T00:00:00.000Z'
};

export const KARAN: Member = {
	id: 'm-karan',
	tripId: TRIP.id,
	userId: 'u-karan',
	displayName: 'Karan',
	upiId: 'karan@okaxis',
	role: 'member',
	joinedAt: '2026-11-20T00:00:00.000Z',
	leftAt: null,
	version: 1,
	createdAt: '2026-11-20T00:00:00.000Z',
	updatedAt: '2026-11-20T00:00:00.000Z'
};

/** Neha joins on Day 4 (4 Dec 2026, 10:00 IST). */
export const NEHA: Member = {
	id: 'm-neha',
	tripId: TRIP.id,
	userId: 'u-neha',
	displayName: 'Neha',
	upiId: null,
	role: 'member',
	joinedAt: '2026-12-04T04:30:00.000Z',
	leftAt: null,
	version: 1,
	createdAt: '2026-12-04T04:30:00.000Z',
	updatedAt: '2026-12-04T04:30:00.000Z'
};

export const MEMBERS = [AMAN, RIYA, KARAN, NEHA];

function equalShares(total: number, ids: string[]) {
	const split = splitEqual(total, ids);
	return Object.entries(split).map(([memberId, amount]) => ({
		memberId,
		amount,
		adminOverride: false
	}));
}

export const HOTEL: Expense = {
	id: 'e-hotel',
	tripId: TRIP.id,
	title: 'Jaipur hotel (3 nights)',
	amount: 900_000,
	category: 'stay',
	expenseDate: '2026-12-01',
	payerId: AMAN.id,
	splitType: 'equal',
	isFixed: true,
	notes: 'Booked in advance, non-refundable.',
	shares: equalShares(900_000, [AMAN.id, RIYA.id, KARAN.id]),
	createdBy: AMAN.userId,
	clientRequestId: 'seed-expense-hotel',
	version: 1,
	createdAt: '2026-11-20T08:00:00.000Z',
	updatedAt: '2026-11-20T08:00:00.000Z'
};

export const DINNER: Expense = {
	id: 'e-dinner',
	tripId: TRIP.id,
	title: 'Dinner at Handi',
	amount: 240_000,
	category: 'food',
	expenseDate: '2026-12-02',
	payerId: RIYA.id,
	splitType: 'equal',
	isFixed: false,
	notes: null,
	shares: equalShares(240_000, [AMAN.id, RIYA.id, KARAN.id]),
	createdBy: RIYA.userId,
	clientRequestId: 'seed-expense-dinner',
	version: 1,
	createdAt: '2026-12-02T15:30:00.000Z',
	updatedAt: '2026-12-02T15:30:00.000Z'
};

export const SCOOTER: Expense = {
	id: 'e-scooter',
	tripId: TRIP.id,
	title: 'Scooter rentals',
	amount: 120_000,
	category: 'transport',
	expenseDate: '2026-12-04',
	payerId: KARAN.id,
	splitType: 'equal',
	isFixed: false,
	notes: null,
	shares: equalShares(120_000, [AMAN.id, RIYA.id, KARAN.id, NEHA.id]),
	createdBy: KARAN.userId,
	clientRequestId: 'seed-expense-scooter',
	version: 1,
	createdAt: '2026-12-04T11:00:00.000Z',
	updatedAt: '2026-12-04T11:00:00.000Z'
};

export const EXPENSES = [HOTEL, DINNER, SCOOTER];

export const STOPS: Stop[] = [
	{
		id: 's-delhi',
		tripId: TRIP.id,
		name: 'Delhi',
		position: 'a0',
		arriveAt: '2026-12-01T07:00',
		departAt: '2026-12-01T09:00',
		stayMinutes: 120,
		notes: 'Rajdhani Express at 9:10 am',
		modeToNext: 'train',
		version: 1,
		createdAt: '2026-11-20T08:00:00.000Z',
		updatedAt: '2026-11-20T08:00:00.000Z'
	},
	{
		id: 's-jaipur',
		tripId: TRIP.id,
		name: 'Jaipur',
		position: 'a1',
		arriveAt: '2026-12-01T14:00',
		departAt: '2026-12-02T18:00',
		stayMinutes: 1680,
		notes: 'Hotel booked for three nights',
		modeToNext: 'car',
		version: 1,
		createdAt: '2026-11-20T08:00:00.000Z',
		updatedAt: '2026-11-20T08:00:00.000Z'
	},
	{
		id: 's-ajmer',
		tripId: TRIP.id,
		name: 'Ajmer',
		position: 'a1V',
		arriveAt: '2026-12-03T09:00',
		departAt: '2026-12-03T13:00',
		stayMinutes: 240,
		notes: 'Added on Day 3',
		modeToNext: 'car',
		version: 1,
		createdAt: '2026-12-03T05:00:00.000Z',
		updatedAt: '2026-12-03T05:00:00.000Z'
	},
	{
		id: 's-pushkar',
		tripId: TRIP.id,
		name: 'Pushkar',
		position: 'a2',
		arriveAt: '2026-12-03T14:00',
		departAt: '2026-12-04T12:00',
		stayMinutes: 1320,
		notes: 'Sunset at the lake',
		modeToNext: 'bus',
		version: 1,
		createdAt: '2026-11-20T08:00:00.000Z',
		updatedAt: '2026-11-20T08:00:00.000Z'
	},
	{
		id: 's-udaipur',
		tripId: TRIP.id,
		name: 'Udaipur',
		position: 'a3',
		arriveAt: '2026-12-04T20:00',
		departAt: '2026-12-06T18:00',
		stayMinutes: 2760,
		notes: null,
		modeToNext: null,
		version: 1,
		createdAt: '2026-11-20T08:00:00.000Z',
		updatedAt: '2026-11-20T08:00:00.000Z'
	}
];
