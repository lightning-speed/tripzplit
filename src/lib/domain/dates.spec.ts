import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
	addDays,
	addMinutesToLocal,
	clampDateOnly,
	compareDateOnly,
	compareLocalDateTime,
	currentTimeInTimeZone,
	dateKeyInTimeZone,
	dateOnlyFromUTCDate,
	dateOnlyToUTCDate,
	dayNumber,
	daysBetweenInclusive,
	diffLocalMinutes,
	endOfDayInstant,
	formatDate,
	formatDateRange,
	formatDuration,
	formatLocalDateTime,
	formatMonthYear,
	formatTime,
	isDateInRange,
	isValidDateOnly,
	isValidLocalDateTime,
	isValidTimeZone,
	localDateTimeNow,
	localDateTimeParts,
	localDateTimeToUtc,
	nightsBetween,
	parseDateOnly,
	relativeTime,
	todayInTimeZone,
	weekdayShort
} from './dates';

describe('date-only values', () => {
	it('parses real dates and rejects impossible ones', () => {
		expect(parseDateOnly('2026-12-01')).toEqual({ year: 2026, month: 12, day: 1 });
		expect(isValidDateOnly('2024-02-29')).toBe(true);
		expect(isValidDateOnly('2025-02-29')).toBe(false);
		expect(isValidDateOnly('2026-13-01')).toBe(false);
		expect(isValidDateOnly('2026-00-10')).toBe(false);
		expect(isValidDateOnly('01-12-2026')).toBe(false);
		expect(isValidDateOnly('2026-1-1')).toBe(false);
		expect(isValidDateOnly('')).toBe(false);
	});

	it('converts to and from UTC dates without local drift', () => {
		const date = dateOnlyToUTCDate('2026-12-31');
		expect(date.getUTCFullYear()).toBe(2026);
		expect(date.getUTCMonth()).toBe(11);
		expect(date.getUTCDate()).toBe(31);
		expect(dateOnlyFromUTCDate(date)).toBe('2026-12-31');
	});

	it('adds days across months, years and leap days', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
		expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
		expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
		expect(addDays('2026-12-01', 0)).toBe('2026-12-01');
	});

	it('compares and ranges inclusively', () => {
		expect(compareDateOnly('2026-01-01', '2026-01-02')).toBe(-1);
		expect(compareDateOnly('2026-01-02', '2026-01-02')).toBe(0);
		expect(compareDateOnly('2026-01-03', '2026-01-02')).toBe(1);
		expect(isDateInRange('2026-12-01', '2026-12-01', '2026-12-06')).toBe(true);
		expect(isDateInRange('2026-12-06', '2026-12-01', '2026-12-06')).toBe(true);
		expect(isDateInRange('2026-12-07', '2026-12-01', '2026-12-06')).toBe(false);
		expect(() => compareDateOnly('nope', '2026-01-01')).toThrow();
	});

	it('lists inclusive days and counts nights', () => {
		expect(daysBetweenInclusive('2026-12-01', '2026-12-03')).toEqual([
			'2026-12-01',
			'2026-12-02',
			'2026-12-03'
		]);
		expect(daysBetweenInclusive('2026-12-03', '2026-12-01')).toEqual([]);
		expect(daysBetweenInclusive('2026-12-01', '2026-12-01')).toEqual(['2026-12-01']);
		expect(nightsBetween('2026-12-01', '2026-12-06')).toBe(5);
		expect(nightsBetween('2026-12-06', '2026-12-01')).toBe(0);
	});

	it('keeps day arithmetic stable (property test)', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 0, max: 20_000 }),
				fc.integer({ min: -800, max: 800 }),
				(dayOffset, delta) => {
					const base = new Date(Date.UTC(2000, 0, 1 + dayOffset));
					const start = dateOnlyFromUTCDate(base);
					const moved = addDays(start, delta);
					const expected = new Date(base.getTime() + delta * 86_400_000);
					expect(moved).toBe(dateOnlyFromUTCDate(expected));
				}
			),
			{ numRuns: 300 }
		);
	});
});

describe('timezones', () => {
	it('validates IANA names', () => {
		expect(isValidTimeZone('Asia/Kolkata')).toBe(true);
		expect(isValidTimeZone('Europe/London')).toBe(true);
		expect(isValidTimeZone('UTC')).toBe(true);
		expect(isValidTimeZone('Mars/Olympus')).toBe(false);
		expect(isValidTimeZone('')).toBe(false);
	});

	it('derives the calendar date in a timezone, not UTC', () => {
		// 20:00 UTC is already the next day in India.
		expect(dateKeyInTimeZone('2026-12-03T20:00:00.000Z', 'Asia/Kolkata')).toBe('2026-12-04');
		expect(dateKeyInTimeZone('2026-12-03T20:00:00.000Z', 'UTC')).toBe('2026-12-03');
		// 07:59 UTC is still the previous day in Los Angeles during PST.
		expect(dateKeyInTimeZone('2026-12-03T07:59:00.000Z', 'America/Los_Angeles')).toBe('2026-12-02');
		// DST boundary: 2026-03-08 in New York starts at 05:00 UTC.
		expect(dateKeyInTimeZone('2026-03-08T04:59:00.000Z', 'America/New_York')).toBe('2026-03-07');
		expect(dateKeyInTimeZone('2026-03-08T05:00:00.000Z', 'America/New_York')).toBe('2026-03-08');
	});

	it('handles Date inputs, and rejects invalid input', () => {
		const instant = new Date('2026-12-04T04:30:00.000Z');
		expect(dateKeyInTimeZone(instant, 'Asia/Kolkata')).toBe('2026-12-04');
		expect(() => dateKeyInTimeZone('not a date', 'UTC')).toThrow('Invalid timestamp');
		expect(() => dateKeyInTimeZone(instant, 'Nope/Nope')).toThrow('Invalid timezone');
	});

	it('computes today and the clock in a timezone', () => {
		const now = new Date('2026-12-03T19:00:00.000Z'); // 00:30 IST on the 4th
		expect(todayInTimeZone('Asia/Kolkata', now)).toBe('2026-12-04');
		expect(currentTimeInTimeZone('Asia/Kolkata', now)).toBe('00:30');
		expect(localDateTimeNow('Asia/Kolkata', now)).toBe('2026-12-04T00:30');
		expect(todayInTimeZone('America/Los_Angeles', now)).toBe('2026-12-03');
	});

	it('converts wall-clock time in a timezone to UTC', () => {
		expect(localDateTimeToUtc('2026-12-03', '23:59:59', 'Asia/Kolkata')).toBe(
			'2026-12-03T18:29:59.000Z'
		);
		expect(localDateTimeToUtc('2026-12-03', '00:00:00', 'Asia/Kolkata')).toBe(
			'2026-12-02T18:30:00.000Z'
		);
		expect(localDateTimeToUtc('2026-07-01', '12:00:00', 'America/New_York')).toBe(
			'2026-07-01T16:00:00.000Z'
		);
		expect(localDateTimeToUtc('2026-01-01', '12:00:00', 'America/New_York')).toBe(
			'2026-01-01T17:00:00.000Z'
		);
		expect(() => localDateTimeToUtc('2026-02-30', '12:00', 'UTC')).toThrow();
		expect(() => localDateTimeToUtc('2026-12-01', '24:00', 'UTC')).toThrow();
		expect(() => localDateTimeToUtc('2026-12-01', '12:00', 'Nope/Nope')).toThrow();
	});

	it('stores an inclusive leave day as the last instant in the trip timezone', () => {
		const instant = endOfDayInstant('2026-12-03', 'Asia/Kolkata');
		expect(dateKeyInTimeZone(instant, 'Asia/Kolkata')).toBe('2026-12-03');
		expect(dateKeyInTimeZone(instant, 'UTC')).toBe('2026-12-03');
		expect(instant).toBe('2026-12-03T18:29:59.000Z');
	});
});

describe('local date-times', () => {
	it('validates wall-clock strings', () => {
		expect(isValidLocalDateTime('2026-12-01T07:00')).toBe(true);
		expect(isValidLocalDateTime('2026-12-01T23:59')).toBe(true);
		expect(isValidLocalDateTime('2026-12-01T24:00')).toBe(false);
		expect(isValidLocalDateTime('2026-12-01T7:00')).toBe(false);
		expect(isValidLocalDateTime('2026-12-01 07:00')).toBe(false);
		expect(isValidLocalDateTime('2026-02-30T07:00')).toBe(false);
		expect(isValidLocalDateTime('')).toBe(false);
	});

	it('splits and compares', () => {
		expect(localDateTimeParts('2026-12-01T07:05')).toEqual({
			date: '2026-12-01',
			time: '07:05'
		});
		expect(compareLocalDateTime('2026-12-01T07:00', '2026-12-01T08:00')).toBe(-1);
		expect(compareLocalDateTime('2026-12-02T07:00', '2026-12-01T08:00')).toBe(1);
		expect(() => compareLocalDateTime('bad', '2026-12-01T08:00')).toThrow();
	});

	it('adds minutes across hours and days', () => {
		expect(addMinutesToLocal('2026-12-01T23:50', 20)).toBe('2026-12-02T00:10');
		expect(addMinutesToLocal('2026-12-01T00:10', -20)).toBe('2026-11-30T23:50');
		expect(addMinutesToLocal('2024-02-28T23:00', 120)).toBe('2024-02-29T01:00');
	});

	it('measures differences across days', () => {
		expect(diffLocalMinutes('2026-12-01T07:00', '2026-12-01T09:00')).toBe(120);
		expect(diffLocalMinutes('2026-12-01T23:30', '2026-12-02T00:30')).toBe(60);
		expect(diffLocalMinutes('2026-12-02T00:30', '2026-12-01T23:30')).toBe(-60);
		expect(() => diffLocalMinutes('bad', '2026-12-01T23:30')).toThrow();
	});
});

describe('formatting helpers', () => {
	it('formats full dates, ranges and month names', () => {
		expect(formatDate('2026-12-01')).toBe('1 Dec 2026');
		expect(formatDateRange('2026-12-01', '2026-12-06')).toBe('1–6 Dec 2026');
		expect(formatDateRange('2026-12-28', '2027-01-02')).toBe('28 Dec 2026 – 2 Jan 2027');
		expect(formatDateRange('2026-11-30', '2026-12-02')).toBe('30 Nov – 2 Dec 2026');
		expect(formatDateRange('2026-12-01', '2026-12-01')).toBe('1 Dec 2026');
		expect(formatMonthYear('2026-12-01')).toBe('December 2026');
		expect(weekdayShort('2026-12-01')).toBe('Tue');
	});

	it('formats local times and durations', () => {
		expect(formatLocalDateTime('2026-12-01T07:05')).toContain('1 Dec');
		expect(formatLocalDateTime('2026-12-01T07:05')).toContain('7:05');
		expect(formatTime('2026-12-01T19:05')).toContain('7:05');
		expect(formatDuration(0)).toBe('0m');
		expect(formatDuration(59)).toBe('59m');
		expect(formatDuration(60)).toBe('1h');
		expect(formatDuration(90)).toBe('1h 30m');
		expect(formatDuration(1440)).toBe('24h');
		expect(formatDuration(-1)).toBe('');
		expect(formatDuration(Number.NaN)).toBe('');
	});

	it('formats relative timestamps against a fixed now', () => {
		const now = new Date('2026-12-06T12:00:00.000Z');
		expect(relativeTime('2026-12-06T11:59:30.000Z', now)).toBe('just now');
		expect(relativeTime('2026-12-06T11:30:00.000Z', now)).toBe('30m ago');
		expect(relativeTime('2026-12-06T09:00:00.000Z', now)).toBe('3h ago');
		expect(relativeTime('2026-12-04T12:00:00.000Z', now)).toBe('2d ago');
		expect(relativeTime('2026-11-01T12:00:00.000Z', now)).toBe('1 Nov');
		expect(relativeTime('garbage', now)).toBe('');
	});

	it('numbers trip days, clamps, and handles midnight', () => {
		expect(dayNumber('2026-12-01', '2026-12-01')).toBe(1);
		expect(dayNumber('2026-12-01', '2026-12-06')).toBe(6);
		expect(dayNumber('2026-12-01', '2026-11-30')).toBe(0);
		expect(clampDateOnly('2026-11-01', '2026-12-01', '2026-12-06')).toBe('2026-12-01');
		expect(clampDateOnly('2026-12-09', '2026-12-01', '2026-12-06')).toBe('2026-12-06');
		expect(clampDateOnly('2026-12-03', '2026-12-01', '2026-12-06')).toBe('2026-12-03');
	});
});
