import { describe, expect, it } from 'vitest';
import { MemoryStore } from '#lib/server/repositories/memory';
import { createTrip } from '#lib/server/services/trips';

const user = {
	id: 'u-test',
	email: 'test@example.com',
	name: 'Test User',
	isGuest: false,
	emailVerified: true
};

describe('service runtime smoke', () => {
	it('creates a trip with an admin, two stops and an audit entry', async () => {
		const store = new MemoryStore();
		const { trip, member } = await createTrip(store, user, {
			name: 'Goa',
			origin: 'Mumbai',
			destination: 'Panaji',
			startDate: '2026-12-10',
			endDate: '2026-12-14',
			baseCurrency: 'INR',
			timezone: 'Asia/Kolkata',
			cover: 'coast',
			description: null,
			clientRequestId: 'test-create-goa'
		});
		expect(trip.timezone).toBe('Asia/Kolkata');
		expect(member.role).toBe('admin');
		expect(await store.stops.listByTrip(trip.id)).toHaveLength(2);
		expect(await store.activity.listByTrip(trip.id)).toHaveLength(1);
	});
});
