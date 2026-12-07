import { describe, expect, it } from 'vitest';
import {
	closeTripSchema,
	createTripSchema,
	expenseCreateSchema,
	expenseUpdateSchema,
	joinCodeSchema,
	joinTripSchema,
	loginSchema,
	memberLeaveSchema,
	memberNameSchema,
	memberRoleSchema,
	profileSchema,
	signupSchema,
	stopCreateSchema,
	stopMoveSchema,
	stopUpdateSchema,
	tripSettingsSchema,
	zodError
} from './schemas';

const validTrip = {
	name: 'Rajasthan Trip',
	origin: 'Delhi',
	destination: 'Udaipur',
	startDate: '2026-12-01',
	endDate: '2026-12-06',
	baseCurrency: 'INR',
	timezone: 'Asia/Kolkata',
	cover: 'desert',
	description: 'Desert loop',
	clientRequestId: 'req_1234567890'
};

const validExpense = {
	title: 'Dinner',
	amount: '2400.50',
	category: 'food',
	expenseDate: '2026-12-02',
	payerId: 'm-riya',
	splitType: 'equal',
	isFixed: false,
	notes: '',
	participantIds: ['m-aman', 'm-riya'],
	exactShares: {},
	clientRequestId: 'req_expense_0001'
};

function fieldErrors(input: unknown): Record<string, string> {
	const result = createTripSchema.safeParse(input);
	if (result.success) throw new Error('expected the schema to fail');
	return zodError(result.error).fields;
}

describe('createTripSchema', () => {
	it('accepts a valid trip and defaults the cover', () => {
		const parsed = createTripSchema.parse({ ...validTrip, cover: undefined });
		expect(parsed.name).toBe('Rajasthan Trip');
		expect(parsed.cover).toBe('compass');
		expect(parsed.baseCurrency).toBe('INR');
	});

	it('rejects an end date before the start date', () => {
		expect(fieldErrors({ ...validTrip, endDate: '2026-11-30' }).endDate).toContain('after');
	});

	it('rejects unrealistic date ranges', () => {
		expect(fieldErrors({ ...validTrip, endDate: '2028-01-01' }).endDate).toContain('year');
	});

	it('rejects identical origin and destination', () => {
		const errors = fieldErrors({ ...validTrip, destination: 'delhi' });
		expect(errors.destination).toContain('different');
	});

	it('rejects unsupported currencies, timezones and covers', () => {
		expect(fieldErrors({ ...validTrip, baseCurrency: 'XYZ' }).baseCurrency).toContain('currency');
		expect(fieldErrors({ ...validTrip, timezone: 'Mars/Base' }).timezone).toContain('timezone');
		expect(fieldErrors({ ...validTrip, cover: 'swamp' }).cover).toBeDefined();
	});

	it('requires a safe client request id', () => {
		expect(fieldErrors({ ...validTrip, clientRequestId: 'short' }).clientRequestId).toBeDefined();
		expect(
			fieldErrors({ ...validTrip, clientRequestId: 'has spaces here' }).clientRequestId
		).toBeDefined();
	});

	it('trims text and enforces length limits', () => {
		const parsed = createTripSchema.parse({ ...validTrip, name: '  Goa  ' });
		expect(parsed.name).toBe('Goa');
		expect(fieldErrors({ ...validTrip, name: 'x' }).name).toBeDefined();
		expect(fieldErrors({ ...validTrip, name: 'x'.repeat(81) }).name).toBeDefined();
	});

	it('normalises an empty description to null', () => {
		expect(createTripSchema.parse({ ...validTrip, description: '' }).description).toBeNull();
		expect(createTripSchema.parse({ ...validTrip, description: undefined }).description).toBeNull();
	});
});

describe('tripSettingsSchema', () => {
	it('requires a version for optimistic locking', () => {
		expect(
			tripSettingsSchema.safeParse({
				version: '',
				name: 'Trip',
				origin: 'A',
				destination: 'B',
				startDate: '2026-12-01',
				endDate: '2026-12-02',
				timezone: 'UTC',
				cover: 'coast'
			}).success
		).toBe(false);
	});

	it('parses a valid update', () => {
		const parsed = tripSettingsSchema.parse({
			version: '4',
			name: 'New name',
			origin: 'Delhi',
			destination: 'Jaipur',
			startDate: '2026-12-01',
			endDate: '2026-12-02',
			timezone: 'Asia/Kolkata',
			cover: 'city',
			description: '  '
		});
		expect(parsed.version).toBe(4);
		expect(parsed.description).toBeNull();
	});
});

describe('expense schemas', () => {
	it('accepts a valid equal split', () => {
		const parsed = expenseCreateSchema.parse(validExpense);
		expect(parsed.amount).toBe('2400.50');
		expect(parsed.isFixed).toBe(false);
		expect(parsed.notes).toBeNull();
	});

	it('accepts checkbox and boolean values for isFixed', () => {
		for (const value of [true, 'true', 'on', 1]) {
			expect(expenseCreateSchema.parse({ ...validExpense, isFixed: value }).isFixed).toBe(true);
		}
		for (const value of [false, 'false', '', 0, undefined]) {
			expect(expenseCreateSchema.parse({ ...validExpense, isFixed: value }).isFixed).toBe(false);
		}
	});

	it('rejects duplicate participants', () => {
		const result = expenseCreateSchema.safeParse({
			...validExpense,
			participantIds: ['m-aman', 'm-aman']
		});
		expect(result.success).toBe(false);
	});

	it('requires every selected person to have an exact share', () => {
		const result = expenseCreateSchema.safeParse({
			...validExpense,
			splitType: 'exact',
			exactShares: { 'm-aman': '100' }
		});
		expect(result.success).toBe(false);
		if (!result.success) {
			expect(zodError(result.error).message).toContain('exact amount');
		}
	});

	it('rejects an exact share for an unselected person', () => {
		const result = expenseCreateSchema.safeParse({
			...validExpense,
			splitType: 'exact',
			exactShares: { 'm-aman': '100', 'm-riya': '100', 'm-karan': '50' }
		});
		expect(result.success).toBe(false);
	});

	it('accepts exact shares covering everyone', () => {
		const result = expenseCreateSchema.safeParse({
			...validExpense,
			splitType: 'exact',
			exactShares: { 'm-aman': '100', 'm-riya': '100' }
		});
		expect(result.success).toBe(true);
	});

	it('defaults a missing category to other but rejects unknown categories', () => {
		for (const category of ['', undefined, null]) {
			const result = expenseCreateSchema.safeParse({ ...validExpense, category });
			expect(result.success).toBe(true);
			if (result.success) expect(result.data.category).toBe('other');
		}
		expect(expenseCreateSchema.safeParse({ ...validExpense, category: 'bribes' }).success).toBe(
			false
		);
	});

	it('requires a valid date and payer', () => {
		expect(
			expenseCreateSchema.safeParse({ ...validExpense, expenseDate: '2026-02-30' }).success
		).toBe(false);
		expect(expenseCreateSchema.safeParse({ ...validExpense, payerId: '' }).success).toBe(false);
	});

	it('requires an id and version when editing', () => {
		expect(expenseUpdateSchema.safeParse(validExpense).success).toBe(false);
		expect(
			expenseUpdateSchema.safeParse({ ...validExpense, id: 'e-1', version: '2' }).success
		).toBe(true);
	});
});

describe('stop schemas', () => {
	it('normalises empty optional fields to null', () => {
		const parsed = stopCreateSchema.parse({
			name: 'Ajmer',
			afterStopId: 's-jaipur',
			arriveAt: '',
			departAt: '',
			stayMinutes: '',
			notes: '',
			modeToNext: 'car'
		});
		expect(parsed.arriveAt).toBeNull();
		expect(parsed.departAt).toBeNull();
		expect(parsed.stayMinutes).toBeNull();
		expect(parsed.notes).toBeNull();
	});

	it('rejects a departure before arrival', () => {
		const result = stopCreateSchema.safeParse({
			name: 'Ajmer',
			afterStopId: 's-jaipur',
			arriveAt: '2026-12-03T14:00',
			departAt: '2026-12-03T09:00'
		});
		expect(result.success).toBe(false);
	});

	it('validates the mode and numeric stay', () => {
		expect(
			stopCreateSchema.safeParse({
				name: 'Ajmer',
				afterStopId: 's-jaipur',
				stayMinutes: '240',
				modeToNext: 'car'
			}).success
		).toBe(true);
		expect(
			stopCreateSchema.safeParse({
				name: 'Ajmer',
				afterStopId: 's-jaipur',
				stayMinutes: '-1'
			}).success
		).toBe(false);
		expect(
			stopCreateSchema.safeParse({
				name: 'Ajmer',
				afterStopId: 's-jaipur',
				modeToNext: 'teleport'
			}).success
		).toBe(false);
	});

	it('requires version and id for updates, moves and deletes', () => {
		expect(stopUpdateSchema.safeParse({ name: 'X' }).success).toBe(false);
		expect(stopUpdateSchema.safeParse({ id: 's-1', version: 2, name: 'X' }).success).toBe(true);
		expect(stopMoveSchema.safeParse({ id: 's-1', version: 2, direction: 'up' }).success).toBe(true);
		expect(stopMoveSchema.safeParse({ id: 's-1', version: 2, direction: 'left' }).success).toBe(
			false
		);
	});
});

describe('auth, member and profile schemas', () => {
	it('lowercases login emails and rejects invalid ones', () => {
		expect(loginSchema.parse({ email: ' Aman@Example.COM ', password: 'secret' }).email).toBe(
			'aman@example.com'
		);
		expect(loginSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false);
	});

	it('requires an 8 character signup password and a name', () => {
		expect(
			signupSchema.safeParse({ name: 'Aman', email: 'a@b.co', password: '12345678' }).success
		).toBe(true);
		expect(
			signupSchema.safeParse({ name: 'Aman', email: 'a@b.co', password: '1234567' }).success
		).toBe(false);
		expect(
			signupSchema.safeParse({ name: '  ', email: 'a@b.co', password: '12345678' }).success
		).toBe(false);
	});

	it('validates join codes', () => {
		expect(joinCodeSchema.parse(' rajxmpwq ')).toBe('RAJXMPWQ');
		expect(joinCodeSchema.safeParse('ABC').success).toBe(false);
		expect(joinCodeSchema.safeParse('RAJ-2026').success).toBe(false);
		expect(joinCodeSchema.safeParse('RAJ I2026').success).toBe(false);
		expect(joinCodeSchema.safeParse('RAJ2026A').success).toBe(false); // ambiguous 0
		expect(joinTripSchema.safeParse({ displayName: 'Neha' }).success).toBe(true);
	});

	it('validates member operations', () => {
		expect(
			memberNameSchema.safeParse({ memberId: 'm-1', version: 1, displayName: 'A' }).success
		).toBe(true);
		expect(memberRoleSchema.safeParse({ memberId: 'm-1', version: 1, role: 'owner' }).success).toBe(
			false
		);
		expect(
			memberLeaveSchema.safeParse({ memberId: 'm-1', version: 1, leftDate: '2026-12-04' }).success
		).toBe(true);
		expect(
			memberLeaveSchema.safeParse({ memberId: 'm-1', version: 1, leftDate: '2026-12-32' }).success
		).toBe(false);
	});

	it('validates profile currency but allows it to be cleared', () => {
		expect(profileSchema.parse({ displayName: 'Aman' }).defaultCurrency).toBeUndefined();
		expect(profileSchema.parse({ displayName: 'Aman', defaultCurrency: '' }).defaultCurrency).toBe(
			''
		);
		expect(profileSchema.safeParse({ displayName: 'Aman', defaultCurrency: 'XYZ' }).success).toBe(
			false
		);
	});

	it('requires a version to close a trip', () => {
		expect(closeTripSchema.parse({ version: '3' }).version).toBe(3);
		expect(closeTripSchema.safeParse({ version: 0 }).success).toBe(false);
	});
});
