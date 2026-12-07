import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';
import { compareLocalDateTime, diffLocalMinutes, isValidLocalDateTime } from './dates';
import type { Stop } from './types';

export const MIN_STOPS = 2;

/**
 * Stop order uses fractional indexing: inserting or moving a stop writes only
 * that row, so two simultaneous reorders never rewrite each other's rows.
 * Lexicographic order of `position` is the route order; `id` is the tie-break
 * if legacy data ever contains duplicates.
 */
export function sortStops<T extends Pick<Stop, 'position' | 'id'>>(stops: readonly T[]): T[] {
	return [...stops].sort((a, b) =>
		a.position < b.position ? -1 : a.position > b.position ? 1 : a.id.localeCompare(b.id)
	);
}

export function initialPositions(): [string, string] {
	return generateNKeysBetween(null, null, 2) as [string, string];
}

export function positionBetween(a: string | null, b: string | null): string {
	try {
		const key = generateKeyBetween(a, b);
		// The library returns undefined for ambiguous/duplicate neighbours
		// instead of throwing; treat that as a conflict the user can retry.
		if (typeof key !== 'string') throw new Error('No key');
		if (a !== null && key <= a) throw new Error('No key');
		if (b !== null && key >= b) throw new Error('No key');
		return key;
	} catch {
		throw new Error('Could not find a position between those stops. Refresh and try again.');
	}
}

export function insertPositionAfter(stops: readonly Stop[], afterStopId: string): string {
	const ordered = sortStops(stops);
	const index = ordered.findIndex((stop) => stop.id === afterStopId);
	if (index === -1) throw new Error('That stop no longer exists. Refresh and try again.');
	if (index === ordered.length - 1) {
		throw new Error('Add intermediate stops before the destination.');
	}
	return positionBetween(ordered[index].position, ordered[index + 1].position);
}

export function appendPosition(stops: readonly Stop[]): string {
	const ordered = sortStops(stops);
	const last = ordered.at(-1);
	return positionBetween(last?.position ?? null, null);
}

/**
 * Moving is constrained so origin (first) and destination (last) never move.
 * Returns the new fractional position, or null when the move is not allowed.
 */
export function reorderPosition(
	stops: readonly Stop[],
	stopId: string,
	direction: 'up' | 'down'
): string | null {
	const ordered = sortStops(stops);
	const index = ordered.findIndex((stop) => stop.id === stopId);
	if (index === -1) throw new Error('That stop no longer exists. Refresh and try again.');
	if (ordered.length <= 2) return null;
	if (direction === 'up') {
		if (index <= 1) return null;
		return positionBetween(ordered[index - 2].position, ordered[index - 1].position);
	}
	// Origin (index 0) and destination (last) never move.
	if (index === 0) return null;
	if (index >= ordered.length - 2) return null;
	return positionBetween(ordered[index + 1].position, ordered[index + 2].position);
}

export function canMoveStop(
	stops: readonly Stop[],
	stopId: string,
	direction: 'up' | 'down'
): boolean {
	try {
		return reorderPosition(stops, stopId, direction) !== null;
	} catch {
		return false;
	}
}

export interface StopWarning {
	stopId: string;
	message: string;
}

export function validateStopTiming(stop: {
	id: string;
	arriveAt: string | null;
	departAt: string | null;
	stayMinutes: number | null;
}): StopWarning[] {
	const warnings: StopWarning[] = [];
	if (stop.arriveAt && !isValidLocalDateTime(stop.arriveAt)) {
		warnings.push({ stopId: stop.id, message: 'Arrival time is invalid.' });
	}
	if (stop.departAt && !isValidLocalDateTime(stop.departAt)) {
		warnings.push({ stopId: stop.id, message: 'Departure time is invalid.' });
	}
	if (
		stop.arriveAt &&
		stop.departAt &&
		isValidLocalDateTime(stop.arriveAt) &&
		isValidLocalDateTime(stop.departAt) &&
		compareLocalDateTime(stop.departAt, stop.arriveAt) < 0
	) {
		warnings.push({ stopId: stop.id, message: 'Departure is before arrival.' });
	}
	if (
		stop.arriveAt &&
		stop.departAt &&
		isValidLocalDateTime(stop.arriveAt) &&
		isValidLocalDateTime(stop.departAt) &&
		stop.stayMinutes !== null &&
		stop.stayMinutes > 0
	) {
		const gap = diffLocalMinutes(stop.arriveAt, stop.departAt);
		if (gap !== stop.stayMinutes) {
			warnings.push({
				stopId: stop.id,
				message: 'Duration of stay does not match the arrival and departure times.'
			});
		}
	}
	return warnings;
}

export function validateRoute(stops: readonly Stop[]): StopWarning[] {
	const warnings: StopWarning[] = [];
	if (stops.length < MIN_STOPS) {
		warnings.push({ stopId: '', message: 'A route needs at least an origin and a destination.' });
	}
	const positions = new Set<string>();
	for (const stop of stops) {
		if (!stop.name.trim()) warnings.push({ stopId: stop.id, message: 'Stop name is empty.' });
		if (positions.has(stop.position)) {
			warnings.push({ stopId: stop.id, message: 'Two stops share the same position.' });
		}
		positions.add(stop.position);
		warnings.push(...validateStopTiming(stop));
	}
	return warnings;
}

export function routeSummary(stops: readonly Pick<Stop, 'name' | 'position' | 'id'>[]): string {
	return sortStops(stops)
		.map((stop) => stop.name)
		.join(' → ');
}

export interface RouteLeg {
	from: Stop;
	to: Stop;
	mode: Stop['modeToNext'];
}

export function routeLegs(stops: readonly Stop[]): RouteLeg[] {
	const ordered = sortStops(stops);
	const legs: RouteLeg[] = [];
	for (let i = 0; i < ordered.length - 1; i++) {
		legs.push({ from: ordered[i], to: ordered[i + 1], mode: ordered[i].modeToNext });
	}
	return legs;
}

export function stopDurationMinutes(stop: Stop): number | null {
	if (stop.stayMinutes !== null) return stop.stayMinutes;
	if (stop.arriveAt && stop.departAt) {
		try {
			return diffLocalMinutes(stop.arriveAt, stop.departAt);
		} catch {
			return null;
		}
	}
	return null;
}

/** Trip-day index (1-based) of a stop's arrival date, if available. */
export function stopDayNumber(stop: Stop, startDate: string): number | null {
	if (!stop.arriveAt) return null;
	const date = stop.arriveAt.slice(0, 10);
	const start = new Date(`${startDate}T00:00:00Z`).getTime();
	const current = new Date(`${date}T00:00:00Z`).getTime();
	if (Number.isNaN(start) || Number.isNaN(current)) return null;
	return Math.round((current - start) / 86_400_000) + 1;
}
