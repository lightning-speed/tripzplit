/**
 * Calendar and clock helpers.
 *
 * Trip dates are calendar days (`YYYY-MM-DD`) and are deliberately not tied
 * to a JavaScript Date's local timezone. Stop times are wall-clock strings in
 * the trip's timezone (`YYYY-MM-DDTHH:mm`). Timestamps are ISO-8601 UTC.
 */

export const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const LOCAL_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function parseDateOnly(value: string): { year: number; month: number; day: number } {
	if (!DATE_ONLY_RE.test(value)) throw new Error('Expected a YYYY-MM-DD date');
	const [year, month, day] = value.split('-').map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	if (
		date.getUTCFullYear() !== year ||
		date.getUTCMonth() !== month - 1 ||
		date.getUTCDate() !== day
	) {
		throw new Error('That date does not exist');
	}
	return { year, month, day };
}

export function isValidDateOnly(value: string): boolean {
	try {
		parseDateOnly(value);
		return true;
	} catch {
		return false;
	}
}

export function dateOnlyToUTCDate(value: string): Date {
	const { year, month, day } = parseDateOnly(value);
	return new Date(Date.UTC(year, month - 1, day));
}

export function dateOnlyFromUTCDate(date: Date): string {
	return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(
		date.getUTCDate()
	).padStart(2, '0')}`;
}

export function addDays(value: string, days: number): string {
	const date = dateOnlyToUTCDate(value);
	date.setUTCDate(date.getUTCDate() + days);
	return dateOnlyFromUTCDate(date);
}

export function compareDateOnly(a: string, b: string): number {
	parseDateOnly(a);
	parseDateOnly(b);
	return a < b ? -1 : a > b ? 1 : 0;
}

export function isDateInRange(date: string, start: string, end: string): boolean {
	return compareDateOnly(date, start) >= 0 && compareDateOnly(date, end) <= 0;
}

export function daysBetweenInclusive(start: string, end: string): string[] {
	if (compareDateOnly(start, end) > 0) return [];
	const out: string[] = [];
	let cursor = start;
	let guard = 0;
	while (compareDateOnly(cursor, end) <= 0) {
		out.push(cursor);
		cursor = addDays(cursor, 1);
		// A safety valve against a corrupt range, not a product limit. The
		// product limit (370 days) is enforced by the schemas.
		if (++guard > 4000) throw new Error('Date range is too long');
	}
	return out;
}

export function nightsBetween(start: string, end: string): number {
	return Math.max(0, daysBetweenInclusive(start, end).length - 1);
}

export function isValidTimeZone(timeZone: string): boolean {
	try {
		new Intl.DateTimeFormat('en-US', { timeZone }).format(new Date());
		return true;
	} catch {
		return false;
	}
}

/** The calendar date of an instant, in the trip's timezone. */
export function dateKeyInTimeZone(instant: string | Date, timeZone: string): string {
	const date = instant instanceof Date ? instant : new Date(instant);
	if (Number.isNaN(date.getTime())) throw new Error('Invalid timestamp');
	if (!isValidTimeZone(timeZone)) throw new Error('Invalid timezone');
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(date);
	const get = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((part) => part.type === type)?.value ?? '';
	const year = get('year');
	const month = get('month');
	const day = get('day');
	if (!year || !month || !day) throw new Error('Could not read date');
	return `${year}-${month}-${day}`;
}

/** Offset of a timezone at an instant, in milliseconds (east of UTC positive). */
function timeZoneOffsetMs(instantMs: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(new Date(instantMs));
	const value = (type: Intl.DateTimeFormatPartTypes) =>
		Number(parts.find((part) => part.type === type)?.value ?? Number.NaN);
	const asUtc = Date.UTC(
		value('year'),
		value('month') - 1,
		value('day'),
		value('hour'),
		value('minute'),
		value('second')
	);
	return asUtc - instantMs;
}

/**
 * Convert a wall-clock date and time in a timezone to a UTC ISO timestamp.
 * Ambiguous DST times resolve to the first occurrence; nonexistent times throw.
 */
export function localDateTimeToUtc(date: string, time: string, timeZone: string): string {
	if (!isValidDateOnly(date)) throw new Error('Invalid date');
	if (!/^\d{2}:\d{2}(:\d{2})?$/.test(time)) throw new Error('Invalid time');
	if (!isValidTimeZone(timeZone)) throw new Error('Invalid timezone');
	const { year, month, day } = parseDateOnly(date);
	const [hours, minutes, seconds = 0] = time.split(':').map(Number);
	if (hours > 23 || minutes > 59 || seconds > 59) throw new Error('Invalid time');

	const target = Date.UTC(year, month - 1, day, hours, minutes, seconds);
	let guess = target;
	for (let i = 0; i < 4; i++) {
		const next = target - timeZoneOffsetMs(guess, timeZone);
		if (next === guess) break;
		guess = next;
	}
	const check = dateKeyInTimeZone(new Date(guess), timeZone);
	const clock = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23'
	}).format(new Date(guess));
	if (
		check !== date ||
		clock !==
			`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
	) {
		throw new Error('That time does not exist in the trip timezone');
	}
	return new Date(guess).toISOString();
}

/** Last instant of a calendar day in a timezone, stored as UTC ISO. */
export function endOfDayInstant(date: string, timeZone: string): string {
	return localDateTimeToUtc(date, '23:59:59', timeZone);
}

export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
	return dateKeyInTimeZone(now, timeZone);
}

export function nowIso(): string {
	return new Date().toISOString();
}

export function isValidLocalDateTime(value: string): boolean {
	if (!LOCAL_DATETIME_RE.test(value)) return false;
	const [datePart, timePart] = value.split('T');
	if (!isValidDateOnly(datePart)) return false;
	const [hours, minutes] = timePart.split(':').map(Number);
	return hours >= 0 && hours <= 23 && minutes >= 0 && minutes <= 59;
}

export function localDateTimeParts(value: string): { date: string; time: string } {
	if (!isValidLocalDateTime(value)) throw new Error('Invalid local date and time');
	const [date, time] = value.split('T');
	return { date, time };
}

export function compareLocalDateTime(a: string, b: string): number {
	if (!isValidLocalDateTime(a) || !isValidLocalDateTime(b)) {
		throw new Error('Invalid local date and time');
	}
	return a < b ? -1 : a > b ? 1 : 0;
}

export function addMinutesToLocal(value: string, minutes: number): string {
	const { date, time } = localDateTimeParts(value);
	const [hours, mins] = time.split(':').map(Number);
	const base = dateOnlyToUTCDate(date);
	base.setUTCHours(hours, mins + minutes, 0, 0);
	return `${dateOnlyFromUTCDate(base)}T${String(base.getUTCHours()).padStart(2, '0')}:${String(
		base.getUTCMinutes()
	).padStart(2, '0')}`;
}

export function diffLocalMinutes(start: string, end: string): number {
	const { date: startDate, time: startTime } = localDateTimeParts(start);
	const { date: endDate, time: endTime } = localDateTimeParts(end);
	const [sh, sm] = startTime.split(':').map(Number);
	const [eh, em] = endTime.split(':').map(Number);
	const a = dateOnlyToUTCDate(startDate);
	a.setUTCHours(sh, sm, 0, 0);
	const b = dateOnlyToUTCDate(endDate);
	b.setUTCHours(eh, em, 0, 0);
	return Math.round((b.getTime() - a.getTime()) / 60_000);
}

export function formatDate(
	dateOnly: string,
	options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' },
	locale = 'en-GB'
): string {
	const date = dateOnlyToUTCDate(dateOnly);
	return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date);
}

export function formatDateRange(start: string, end: string, locale = 'en-GB'): string {
	const startParts = parseDateOnly(start);
	const endParts = parseDateOnly(end);
	if (start === end)
		return formatDate(start, { day: 'numeric', month: 'short', year: 'numeric' }, locale);
	if (startParts.year === endParts.year && startParts.month === endParts.month) {
		return `${startParts.day}–${formatDate(end, { day: 'numeric', month: 'short', year: 'numeric' }, locale)}`;
	}
	if (startParts.year === endParts.year) {
		return `${formatDate(start, { day: 'numeric', month: 'short' }, locale)} – ${formatDate(
			end,
			{ day: 'numeric', month: 'short', year: 'numeric' },
			locale
		)}`;
	}
	return `${formatDate(start)} – ${formatDate(end)}`;
}

export function formatLocalDateTime(value: string, locale = 'en-GB'): string {
	const { date, time } = localDateTimeParts(value);
	const [hours, minutes] = time.split(':').map(Number);
	const dateLabel = formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' }, locale);
	const clock = new Intl.DateTimeFormat(locale, {
		hour: 'numeric',
		minute: '2-digit',
		hour12: true,
		timeZone: 'UTC'
	}).format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
	return `${dateLabel}, ${clock}`;
}

export function formatTime(value: string, locale = 'en-GB'): string {
	const { time } = localDateTimeParts(value);
	const [hours, minutes] = time.split(':').map(Number);
	return new Intl.DateTimeFormat(locale, {
		hour: 'numeric',
		minute: '2-digit',
		hour12: true,
		timeZone: 'UTC'
	}).format(new Date(Date.UTC(2000, 0, 1, hours, minutes)));
}

export function formatDuration(minutes: number): string {
	if (!Number.isFinite(minutes) || minutes < 0) return '';
	if (minutes < 60) return `${Math.round(minutes)}m`;
	const hours = Math.floor(minutes / 60);
	const mins = Math.round(minutes % 60);
	if (mins === 0) return `${hours}h`;
	return `${hours}h ${mins}m`;
}

export function relativeTime(isoTimestamp: string, now: Date = new Date()): string {
	const then = new Date(isoTimestamp);
	if (Number.isNaN(then.getTime())) return '';
	const diff = Math.max(0, now.getTime() - then.getTime());
	const minute = 60_000;
	const hour = 60 * minute;
	const day = 24 * hour;
	if (diff < minute) return 'just now';
	if (diff < hour) return `${Math.floor(diff / minute)}m ago`;
	if (diff < day) return `${Math.floor(diff / hour)}h ago`;
	if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`;
	return formatDate(dateOnlyFromUTCDate(then), { day: 'numeric', month: 'short' });
}

export function dayNumber(start: string, date: string): number {
	const startDate = dateOnlyToUTCDate(start);
	const target = dateOnlyToUTCDate(date);
	return Math.floor((target.getTime() - startDate.getTime()) / 86_400_000) + 1;
}

export function clampDateOnly(date: string, start: string, end: string): string {
	if (compareDateOnly(date, start) < 0) return start;
	if (compareDateOnly(date, end) > 0) return end;
	return date;
}

export function currentTimeInTimeZone(timeZone: string, now: Date = new Date()): string {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone,
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(now);
	const hour = parts.find((part) => part.type === 'hour')?.value ?? '00';
	const minute = parts.find((part) => part.type === 'minute')?.value ?? '00';
	return `${hour}:${minute}`;
}

export function localDateTimeNow(timeZone: string, now: Date = new Date()): string {
	return `${todayInTimeZone(timeZone, now)}T${currentTimeInTimeZone(timeZone, now)}`;
}

export function formatMonthYear(dateOnly: string, locale = 'en-GB'): string {
	return formatDate(dateOnly, { month: 'long', year: 'numeric' }, locale);
}

export function weekdayShort(dateOnly: string, locale = 'en-GB'): string {
	return formatDate(dateOnly, { weekday: 'short' }, locale);
}
