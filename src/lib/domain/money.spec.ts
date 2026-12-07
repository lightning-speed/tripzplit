import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
	CURRENCIES,
	formatMinor,
	formatMinorCompact,
	isSupportedCurrency,
	minorToInput,
	parseAmountToMinor,
	splitEqual,
	stableHash,
	sumMinor,
	toMajor,
	validateExactSplit
} from './money';

describe('currency table', () => {
	it('knows every advertised currency and rejects unknown ones', () => {
		for (const code of Object.keys(CURRENCIES)) {
			expect(isSupportedCurrency(code)).toBe(true);
			expect(isSupportedCurrency(code.toLowerCase())).toBe(true);
		}
		expect(isSupportedCurrency('XYZ')).toBe(false);
		expect(isSupportedCurrency('')).toBe(false);
		expect(() => parseAmountToMinor('10', 'XYZ')).toThrow('Unsupported currency');
	});

	it('uses the right exponent for zero, two and three decimal currencies', () => {
		expect(parseAmountToMinor('5', 'JPY')).toBe(5);
		expect(parseAmountToMinor('5.00', 'INR')).toBe(500);
		expect(parseAmountToMinor('5.5', 'USD')).toBe(550);
		expect(parseAmountToMinor('5.125', 'KWD')).toBe(5125);
		expect(parseAmountToMinor('0.001', 'BHD')).toBe(1);
	});
});

describe('parseAmountToMinor', () => {
	it.each([
		['0', 0],
		['1', 100],
		['1.5', 150],
		['1.05', 105],
		['1.50', 150],
		['12', 1200],
		['1,234.56', 123456],
		['12,34,567.89', 123456789],
		['₹2,400', 240000],
		[' ₹ 2 400 ', 240000],
		['+42', 4200]
	])('parses %j into %i paise', (input, expected) => {
		expect(parseAmountToMinor(input, 'INR')).toBe(expected);
	});

	it('handles the largest amount Appwrite can store', () => {
		expect(parseAmountToMinor('20000000', 'INR')).toBe(2_000_000_000);
		expect(() => parseAmountToMinor('20000000.01', 'INR')).toThrow('too large');
	});

	it('keeps floating point out of the parse', () => {
		expect(parseAmountToMinor('1.10', 'INR')).toBe(110);
		expect(parseAmountToMinor('0.29', 'USD')).toBe(29);
		expect(() => parseAmountToMinor('1.005', 'USD')).toThrow('Maximum 2 decimal');
		expect(parseAmountToMinor('1.005', 'KWD')).toBe(1005);
	});

	it('rejects negatives, garbage, and too many decimals', () => {
		expect(() => parseAmountToMinor('-1', 'INR')).toThrow('negative');
		expect(() => parseAmountToMinor('', 'INR')).toThrow('Enter an amount');
		expect(() => parseAmountToMinor('   ', 'INR')).toThrow('Enter an amount');
		expect(() => parseAmountToMinor('abc', 'INR')).toThrow('valid amount');
		expect(() => parseAmountToMinor('1.2.3', 'INR')).toThrow('valid amount');
		expect(() => parseAmountToMinor('1.234', 'INR')).toThrow('Maximum 2 decimal');
		expect(() => parseAmountToMinor('1.5', 'JPY')).toThrow('decimal');
		expect(() => parseAmountToMinor('1,2,3', 'INR')).toThrow('commas');
		expect(() => parseAmountToMinor('1,23,45', 'INR')).toThrow('commas');
		expect(() => parseAmountToMinor('1e5', 'INR')).toThrow('valid amount');
		expect(() => parseAmountToMinor('9999999999999', 'INR')).toThrow('too large');
	});
});

describe('formatting', () => {
	it('formats paise as Indian rupees', () => {
		const text = formatMinor(12345678, 'INR');
		expect(text).toContain('1,23,456.78');
		expect(text).toMatch(/₹/);
	});

	it('formats zero-decimal currencies without decimals', () => {
		const text = formatMinor(1250, 'JPY');
		expect(text).toContain('1,250');
		expect(text).not.toContain('.');
	});

	it('can hide decimals for dense layouts', () => {
		const text = formatMinor(123456, 'INR', { showDecimals: false });
		expect(text).toContain('1,235'); // nearest rupee, standard rounding
		expect(text).not.toContain('.00');
	});

	it('supports explicit sign display for balances', () => {
		const text = formatMinor(490000, 'INR', { signDisplay: 'always' });
		expect(text).toContain('+');
	});

	it('rejects non-integer minor units', () => {
		expect(() => formatMinor(1.5, 'INR')).toThrow('integer');
		expect(() => formatMinor(Number.NaN, 'INR')).toThrow('integer');
		expect(() => formatMinor(2 ** 53, 'INR')).toThrow('integer');
	});

	it('round-trips through the input format', () => {
		for (const [amount, currency] of [
			[0, 'INR'],
			[1, 'INR'],
			[105, 'INR'],
			[123456789, 'INR'],
			[5125, 'KWD'],
			[1250, 'JPY'],
			[999, 'USD']
		] as const) {
			expect(parseAmountToMinor(minorToInput(amount, currency), currency)).toBe(amount);
		}
	});

	it('produces a compact form without throwing', () => {
		expect(formatMinorCompact(123456789, 'INR')).toMatch(/₹/);
		expect(formatMinorCompact(0, 'USD')).toContain('0');
	});

	it('converts to major units for charts only', () => {
		expect(toMajor(123456, 'INR')).toBe(1234.56);
		expect(toMajor(1250, 'JPY')).toBe(1250);
		expect(toMajor(5125, 'KWD')).toBe(5.125);
	});
});

describe('splitEqual', () => {
	it('splits exactly, giving the odd paise to a deterministic member', () => {
		const shares = splitEqual(100, ['a', 'b', 'c']);
		expect(shares).toEqual({ a: 34, b: 33, c: 33 });
		expect(sumMinor(Object.values(shares))).toBe(100);
	});

	it('is independent of participant order', () => {
		expect(splitEqual(101, ['c', 'a', 'b'])).toEqual(splitEqual(101, ['a', 'b', 'c']));
	});

	it('rotates the remainder with a seed but keeps the same total', () => {
		const recipients = new Set<string>();
		for (let i = 0; i < 64; i++) {
			const shares = splitEqual(1, ['alice', 'bob', 'carol'], `seed-${i}`);
			expect(sumMinor(Object.values(shares))).toBe(1);
			recipients.add(Object.entries(shares).find(([, value]) => value === 1)![0]);
		}
		expect(recipients.size).toBeGreaterThan(1);
	});

	it('handles a zero total and a single participant', () => {
		expect(splitEqual(0, ['a'])).toEqual({ a: 0 });
		expect(splitEqual(7, ['a'])).toEqual({ a: 7 });
	});

	it('rejects an empty participant list, duplicates and negatives', () => {
		expect(() => splitEqual(10, [])).toThrow('at least one');
		expect(() => splitEqual(10, ['a', 'a'])).toThrow('Duplicate');
		expect(() => splitEqual(-1, ['a'])).toThrow('negative');
		expect(() => splitEqual(1.5, ['a'])).toThrow('integer');
	});

	it('always conserves the total (property test)', () => {
		fc.assert(
			fc.property(
				fc.integer({ min: 0, max: 2_000_000_000 }),
				fc.uniqueArray(fc.stringMatching(/^[a-z0-9]{1,8}$/), { minLength: 1, maxLength: 20 }),
				fc.option(fc.string()),
				(total, ids, seed) => {
					const shares = splitEqual(total, ids, seed ?? undefined);
					expect(sumMinor(Object.values(shares))).toBe(total);
					expect(Object.keys(shares).sort()).toEqual([...ids].sort());
					const base = Math.floor(total / ids.length);
					for (const value of Object.values(shares)) {
						expect(value === base || value === base + 1).toBe(true);
					}
				}
			),
			{ numRuns: 500 }
		);
	});
});

describe('validateExactSplit', () => {
	it('accepts exact shares that add up', () => {
		expect(validateExactSplit(1000, { a: 250, b: 750 })).toEqual({
			valid: true,
			total: 1000,
			assigned: 1000,
			remaining: 0
		});
	});

	it('reports the remaining amount', () => {
		const result = validateExactSplit(1000, { a: 250, b: 500 });
		expect(result.valid).toBe(false);
		expect(result.remaining).toBe(250);
	});

	it('allows a zero share for a participant', () => {
		expect(validateExactSplit(100, { a: 100, b: 0 }).valid).toBe(true);
	});

	it('rejects over-assignment, negatives and fractions', () => {
		expect(validateExactSplit(100, { a: 120 }).valid).toBe(false);
		expect(() => validateExactSplit(100, { a: -1 })).toThrow('negative');
		expect(() => validateExactSplit(100, { a: 10.5 })).toThrow('integer');
		expect(() => validateExactSplit(100, { '': 100 })).toThrow('Invalid participant');
		expect(() => validateExactSplit(-1, { a: -1 })).toThrow('negative');
	});
});

describe('stableHash', () => {
	it('is deterministic and unsigned', () => {
		expect(stableHash('abc')).toBe(stableHash('abc'));
		expect(stableHash('abc')).not.toBe(stableHash('abd'));
		expect(stableHash('')).toBeGreaterThanOrEqual(0);
		expect(stableHash('long string')).toBeLessThan(2 ** 32);
	});
});
