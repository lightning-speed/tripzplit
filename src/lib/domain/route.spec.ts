import { describe, expect, it } from 'vitest';
import {
	appendPosition,
	canMoveStop,
	initialPositions,
	insertPositionAfter,
	positionBetween,
	reorderPosition,
	routeLegs,
	routeSummary,
	sortStops,
	stopDayNumber,
	stopDurationMinutes,
	validateRoute,
	validateStopTiming
} from './route';
import type { Stop } from './types';
import { STOPS, TRIP } from './test-fixtures';

function stop(overrides: Partial<Stop>): Stop {
	return {
		id: 's-test',
		tripId: TRIP.id,
		name: 'Test',
		position: 'a5',
		arriveAt: null,
		departAt: null,
		stayMinutes: null,
		notes: null,
		modeToNext: null,
		version: 1,
		createdAt: '2026-11-20T08:00:00.000Z',
		updatedAt: '2026-11-20T08:00:00.000Z',
		...overrides
	};
}

function names(stops: Stop[]): string[] {
	return sortStops(stops).map((s) => s.name);
}

describe('ordering', () => {
	it('sorts by fractional position', () => {
		expect(names([...STOPS].reverse())).toEqual(['Delhi', 'Jaipur', 'Ajmer', 'Pushkar', 'Udaipur']);
	});

	it('falls back to id when positions collide (legacy data)', () => {
		const a = stop({ id: 'a', name: 'A', position: 'a5' });
		const b = stop({ id: 'b', name: 'B', position: 'a5' });
		expect(names([b, a])).toEqual(['A', 'B']);
	});

	it('creates two increasing initial positions', () => {
		const [first, second] = initialPositions();
		expect(first < second).toBe(true);
		expect(first).toBe('a0');
	});

	it('appends after the last stop', () => {
		const appended = appendPosition(STOPS);
		const all = [...STOPS, stop({ id: 's-new', name: 'Mount Abu', position: appended })];
		expect(names(all).at(-1)).toBe('Mount Abu');
		expect(names(all).at(-2)).toBe('Udaipur');
	});

	it('inserts between two stops', () => {
		const inserted = insertPositionAfter(STOPS, 's-jaipur');
		const all = [...STOPS, stop({ id: 's-new', name: 'Ajmer bypass', position: inserted })];
		const order = names(all);
		expect(order.indexOf('Ajmer bypass')).toBe(2);
		expect(order[1]).toBe('Jaipur');
		expect(order[3]).toBe('Ajmer');
	});

	it('refuses to insert after the final destination', () => {
		expect(() => insertPositionAfter(STOPS, 's-udaipur')).toThrow('intermediate stops');
		expect(() => insertPositionAfter(STOPS, 'missing')).toThrow('no longer exists');
	});

	it('produces valid keys between neighbours', () => {
		const key = positionBetween('a1', 'a2');
		expect(key > 'a1').toBe(true);
		expect(key < 'a2').toBe(true);
		expect(positionBetween(null, 'a0') < 'a0').toBe(true);
		expect(positionBetween('a0', null) > 'a0').toBe(true);
		expect(() => positionBetween('a2', 'a1')).toThrow('position');
	});
});

describe('reordering', () => {
	it('moves an inner stop up and down, never past the ends', () => {
		const up = reorderPosition(STOPS, 's-ajmer', 'up');
		expect(up).not.toBeNull();
		const movedUp = STOPS.map((s) => (s.id === 's-ajmer' ? { ...s, position: up! } : s));
		expect(names(movedUp)).toEqual(['Delhi', 'Ajmer', 'Jaipur', 'Pushkar', 'Udaipur']);

		const down = reorderPosition(STOPS, 's-ajmer', 'down');
		expect(down).not.toBeNull();
		const movedDown = STOPS.map((s) => (s.id === 's-ajmer' ? { ...s, position: down! } : s));
		expect(names(movedDown)).toEqual(['Delhi', 'Jaipur', 'Pushkar', 'Ajmer', 'Udaipur']);
	});

	it('keeps origin first and destination last', () => {
		expect(reorderPosition(STOPS, 's-delhi', 'up')).toBeNull();
		expect(reorderPosition(STOPS, 's-jaipur', 'up')).toBeNull();
		expect(reorderPosition(STOPS, 's-pushkar', 'down')).toBeNull();
		expect(reorderPosition(STOPS, 's-udaipur', 'down')).toBeNull();
		expect(canMoveStop(STOPS, 's-delhi', 'up')).toBe(false);
		expect(canMoveStop(STOPS, 's-ajmer', 'up')).toBe(true);
		expect(canMoveStop(STOPS, 's-ajmer', 'down')).toBe(true);
	});

	it('does not reorder a two-stop trip', () => {
		const two = [STOPS[0], STOPS[4]];
		expect(reorderPosition(two, two[0].id, 'down')).toBeNull();
		expect(reorderPosition(two, two[1].id, 'up')).toBeNull();
	});

	it('throws for an unknown stop', () => {
		expect(() => reorderPosition(STOPS, 'missing', 'up')).toThrow();
		expect(canMoveStop(STOPS, 'missing', 'up')).toBe(false);
	});

	it('allows up to 50 sequential moves without key exhaustion (property test)', () => {
		let stops = [
			STOPS[0],
			stop({ id: 'm', name: 'Middle', position: 'a1' }),
			stop({ id: 'o', name: 'Other', position: 'a2' }),
			STOPS[4]
		];
		// Repeatedly move the middle stop up and down using fresh neighbours.
		for (let i = 0; i < 50; i++) {
			const direction = i % 2 === 0 ? 'down' : 'up';
			const next = reorderPosition(stops, 'm', direction);
			expect(next).not.toBeNull();
			stops = stops.map((s) => (s.id === 'm' ? { ...s, position: next! } : s));
			const positions = stops.map((s) => s.position);
			expect(new Set(positions).size).toBe(positions.length);
		}
		expect(names(stops)).toHaveLength(4);
		expect(names(stops)[0]).toBe('Delhi');
		expect(names(stops).at(-1)).toBe('Udaipur');
	});
});

describe('route summaries and legs', () => {
	it('joins the route with arrows', () => {
		expect(routeSummary(STOPS)).toBe('Delhi → Jaipur → Ajmer → Pushkar → Udaipur');
	});

	it('builds consecutive legs with their travel mode', () => {
		const legs = routeLegs(STOPS);
		expect(legs).toHaveLength(4);
		expect(legs[0]).toMatchObject({ mode: 'train' });
		expect(legs[0].from.name).toBe('Delhi');
		expect(legs[0].to.name).toBe('Jaipur');
		expect(legs[3].from.name).toBe('Pushkar');
		expect(legs[3].to.name).toBe('Udaipur');
		expect(legs[3].mode).toBe('bus');
	});

	it('computes stop durations from stay or times', () => {
		expect(stopDurationMinutes(STOPS[0])).toBe(120);
		expect(
			stopDurationMinutes(stop({ arriveAt: '2026-12-01T09:00', departAt: '2026-12-01T11:30' }))
		).toBe(150);
		expect(stopDurationMinutes(stop({}))).toBeNull();
		expect(stopDurationMinutes(stop({ arriveAt: 'bad', departAt: '2026-12-01T11:30' }))).toBeNull();
	});

	it('computes 1-based trip days for arrivals', () => {
		expect(stopDayNumber(STOPS[0], '2026-12-01')).toBe(1);
		expect(stopDayNumber(STOPS[1], '2026-12-01')).toBe(1);
		expect(stopDayNumber(STOPS[2], '2026-12-01')).toBe(3);
		expect(stopDayNumber(STOPS[4], '2026-12-01')).toBe(4);
		expect(stopDayNumber(stop({}), '2026-12-01')).toBeNull();
		expect(stopDayNumber(STOPS[0], 'nope')).toBeNull();
	});
});

describe('validation warnings', () => {
	it('flags a missing route and empty names', () => {
		expect(validateRoute([])).toEqual([
			{ stopId: '', message: 'A route needs at least an origin and a destination.' }
		]);
		const warnings = validateRoute([stop({ id: 'x', name: '   ' }), STOPS[4]]);
		expect(warnings.some((w) => w.message.includes('empty'))).toBe(true);
	});

	it('flags duplicate positions', () => {
		const warnings = validateRoute([
			stop({ id: 'a', name: 'A', position: 'a0' }),
			stop({ id: 'b', name: 'B', position: 'a0' })
		]);
		expect(warnings.some((w) => w.message.includes('same position'))).toBe(true);
	});

	it('flags impossible timings', () => {
		const warnings = validateStopTiming({
			id: 's',
			arriveAt: '2026-12-01T12:00',
			departAt: '2026-12-01T10:00',
			stayMinutes: null
		});
		expect(warnings.map((w) => w.message)).toContain('Departure is before arrival.');
	});

	it('flags a stay duration that contradicts the clock', () => {
		const warnings = validateStopTiming({
			id: 's',
			arriveAt: '2026-12-01T10:00',
			departAt: '2026-12-01T12:00',
			stayMinutes: 90
		});
		expect(warnings.some((w) => w.message.includes('does not match'))).toBe(true);
		expect(
			validateStopTiming({
				id: 's',
				arriveAt: '2026-12-01T10:00',
				departAt: '2026-12-01T12:00',
				stayMinutes: 120
			})
		).toEqual([]);
	});

	it('flags invalid date-time strings', () => {
		const warnings = validateStopTiming({
			id: 's',
			arriveAt: '2026-12-01 10:00',
			departAt: '2026-12-01T25:00',
			stayMinutes: null
		});
		expect(warnings).toHaveLength(2);
	});
});
