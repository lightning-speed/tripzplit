/**
 * Deterministic money utilities.
 *
 * All arithmetic happens on integer minor units. Input parsing is string based
 * so `1.005 * 100` style floating-point errors can never happen.
 */

export interface CurrencyInfo {
	code: string;
	exponent: number;
	locale: string;
	name: string;
}

export const CURRENCIES: Record<string, CurrencyInfo> = {
	INR: { code: 'INR', exponent: 2, locale: 'en-IN', name: 'Indian rupee' },
	USD: { code: 'USD', exponent: 2, locale: 'en-US', name: 'US dollar' },
	EUR: { code: 'EUR', exponent: 2, locale: 'en-IE', name: 'Euro' },
	GBP: { code: 'GBP', exponent: 2, locale: 'en-GB', name: 'Pound sterling' },
	AED: { code: 'AED', exponent: 2, locale: 'en-AE', name: 'UAE dirham' },
	SGD: { code: 'SGD', exponent: 2, locale: 'en-SG', name: 'Singapore dollar' },
	AUD: { code: 'AUD', exponent: 2, locale: 'en-AU', name: 'Australian dollar' },
	CAD: { code: 'CAD', exponent: 2, locale: 'en-CA', name: 'Canadian dollar' },
	JPY: { code: 'JPY', exponent: 0, locale: 'ja-JP', name: 'Japanese yen' },
	KWD: { code: 'KWD', exponent: 3, locale: 'en-KW', name: 'Kuwaiti dinar' },
	BHD: { code: 'BHD', exponent: 3, locale: 'en-BH', name: 'Bahraini dinar' },
	OMR: { code: 'OMR', exponent: 3, locale: 'en-OM', name: 'Omani rial' }
};

export const SUPPORTED_CURRENCIES = Object.keys(CURRENCIES);

/** The Appwrite integer column is 32-bit; keep a little headroom. */
export const MAX_MINOR = 2_000_000_000;
export const MAX_EXPENSE_MINOR = MAX_MINOR;

export function isSupportedCurrency(currency: string): boolean {
	return Object.prototype.hasOwnProperty.call(CURRENCIES, currency.toUpperCase());
}

export function currencyInfo(currency: string): CurrencyInfo {
	const info = CURRENCIES[currency.toUpperCase()];
	if (!info) throw new Error(`Unsupported currency: ${currency}`);
	return info;
}

export function exponentFor(currency: string): number {
	return currencyInfo(currency).exponent;
}

/** Parse a user-entered major-unit amount into integer minor units. */
export function parseAmountToMinor(input: string, currency: string): number {
	const info = currencyInfo(currency);
	const exponent = info.exponent;
	let value = String(input ?? '').trim();

	if (value === '') throw new Error('Enter an amount');
	// Allow a leading currency symbol and thin/normal spaces; everything else
	// must be a plain decimal number.
	value = value.replace(/^[₹$€£¥]\s*/u, '').replace(/[\s\u00a0\u202f]/g, '');
	if (value.startsWith('-')) throw new Error('Amount cannot be negative');
	if (value.startsWith('+')) value = value.slice(1);

	let normalized: string;
	if (value.includes(',')) {
		// Accept both western grouping (1,234,567) and Indian grouping
		// (12,34,567), because the app targets INR first.
		const western = /^\d{1,3}(,\d{3})+(\.\d+)?$/;
		const indian = /^\d{1,2}(,\d{2})+,\d{3}(\.\d+)?$/;
		if (!western.test(value) && !indian.test(value)) {
			throw new Error('Use commas only as thousands separators');
		}
		normalized = value.replaceAll(',', '');
	} else {
		normalized = value;
	}

	const match = normalized.match(/^(\d+)(?:\.(\d+))?$/);
	if (!match) throw new Error('Enter a valid amount');
	const whole = match[1];
	const fraction = match[2] ?? '';
	if (whole.length > 12) throw new Error('Amount is too large');
	if (exponent === 0 && fraction.length > 0) {
		throw new Error(`${info.code} does not use decimal places`);
	}
	if (fraction.length > exponent) {
		throw new Error(`Maximum ${exponent} decimal place${exponent === 1 ? '' : 's'}`);
	}

	const wholeMinor = Number.parseInt(whole, 10) * 10 ** exponent;
	const fractionMinor = exponent === 0 ? 0 : Number.parseInt(fraction.padEnd(exponent, '0'), 10);
	const minor = wholeMinor + fractionMinor;
	if (!Number.isSafeInteger(minor)) throw new Error('Amount is too large');
	if (minor > MAX_MINOR) throw new Error('Amount is too large');
	return minor;
}

/** Format minor units as a currency string, e.g. ₹1,23,456.00. */
export function formatMinor(
	amount: number,
	currency: string,
	options: { showDecimals?: boolean; signDisplay?: 'auto' | 'never' | 'always' | 'exceptZero' } = {}
): string {
	assertInteger(amount, 'amount');
	const info = currencyInfo(currency);
	const showDecimals = options.showDecimals ?? true;
	const digits = showDecimals ? info.exponent : 0;
	return new Intl.NumberFormat(info.locale, {
		style: 'currency',
		currency: info.code,
		minimumFractionDigits: digits,
		maximumFractionDigits: digits,
		signDisplay: options.signDisplay ?? 'auto'
	}).format(amount / 10 ** info.exponent);
}

/** Plain major-unit string suitable for an <input> value. */
export function minorToInput(amount: number, currency: string): string {
	assertInteger(amount, 'amount');
	const exponent = exponentFor(currency);
	if (exponent === 0) return String(amount);
	const sign = amount < 0 ? '-' : '';
	const abs = Math.abs(amount);
	const whole = Math.floor(abs / 10 ** exponent);
	const fraction = String(abs % 10 ** exponent).padStart(exponent, '0');
	return `${sign}${whole}.${fraction}`;
}

/** Compact display for dashboard cards and chart axes. */
export function formatMinorCompact(amount: number, currency: string): string {
	assertInteger(amount, 'amount');
	const info = currencyInfo(currency);
	return new Intl.NumberFormat(info.locale, {
		style: 'currency',
		currency: info.code,
		notation: 'compact',
		maximumFractionDigits: 1
	}).format(amount / 10 ** info.exponent);
}

export function currencySymbol(currency: string): string {
	const info = currencyInfo(currency);
	const parts = new Intl.NumberFormat(info.locale, {
		style: 'currency',
		currency: info.code
	}).formatToParts(0);
	return parts.find((part) => part.type === 'currency')?.value ?? info.code;
}

export function toMajor(amount: number, currency: string): number {
	return amount / 10 ** exponentFor(currency);
}

function assertInteger(value: number, label: string) {
	if (!Number.isSafeInteger(value)) throw new Error(`${label} must be an integer in minor units`);
}

/** Deterministic 32-bit FNV-1a hash used only to rotate the extra paise. */
export function stableHash(input: string): number {
	let hash = 0x811c9dc5;
	for (let i = 0; i < input.length; i++) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash >>> 0;
}

/**
 * Split a total equally, distributing the remainder one minor unit at a time.
 * The result always sums exactly to `total`. Passing a seed rotates who gets
 * the extra units, so the same member is not always charged the odd paisa.
 */
export function splitEqual(
	total: number,
	memberIds: readonly string[],
	seed?: string
): Record<string, number> {
	assertInteger(total, 'total');
	if (total < 0) throw new Error('Cannot split a negative amount');
	const ids = [...memberIds];
	if (ids.length === 0) throw new Error('Choose at least one participant');
	if (new Set(ids).size !== ids.length) throw new Error('Duplicate participant');
	ids.sort();

	const n = ids.length;
	const base = Math.floor(total / n);
	const remainder = total - base * n;
	const offset = remainder > 0 && seed ? stableHash(seed) % n : 0;

	const shares: Record<string, number> = {};
	for (let i = 0; i < ids.length; i++) {
		const rank = (i - offset + n) % n;
		shares[ids[i]] = base + (rank < remainder ? 1 : 0);
	}

	const sum = Object.values(shares).reduce((acc, value) => acc + value, 0);
	if (sum !== total) throw new Error('Rounding invariant violated');
	return shares;
}

export interface ExactSplitResult {
	valid: boolean;
	total: number;
	assigned: number;
	remaining: number;
}

/** Validate an exact split. `remaining` is what still has to be assigned. */
export function validateExactSplit(
	total: number,
	shares: Readonly<Record<string, number>>
): ExactSplitResult {
	assertInteger(total, 'total');
	if (total < 0) throw new Error('Total cannot be negative');
	let assigned = 0;
	for (const [id, share] of Object.entries(shares)) {
		if (!id) throw new Error('Invalid participant');
		assertInteger(share, 'share');
		if (share < 0) throw new Error('Shares cannot be negative');
		assigned += share;
	}
	return {
		valid: assigned === total,
		total,
		assigned,
		remaining: total - assigned
	};
}

export function sumMinor(values: Iterable<number>): number {
	let total = 0;
	for (const value of values) {
		assertInteger(value, 'value');
		total += value;
	}
	assertInteger(total, 'total');
	return total;
}
