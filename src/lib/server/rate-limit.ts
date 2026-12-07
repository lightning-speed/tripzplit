import { RateLimitError } from './errors';

interface Bucket {
	count: number;
	resetAt: number;
}

const buckets = new Map<string, Bucket>();
let lastSweep = Date.now();

function sweep(now: number) {
	if (now - lastSweep < 60_000) return;
	lastSweep = now;
	for (const [key, bucket] of buckets) {
		if (bucket.resetAt <= now) buckets.delete(key);
	}
}

/**
 * Best-effort per-instance fixed-window limiter. Appwrite Sites may run more
 * than one instance, so this is a speed bump, not a security boundary; the
 * BFF and Appwrite's own rate limits remain authoritative.
 */
export function checkRateLimit(
	key: string,
	limit: number,
	windowMs: number,
	now = Date.now()
): void {
	sweep(now);
	const existing = buckets.get(key);
	if (!existing || existing.resetAt <= now) {
		buckets.set(key, { count: 1, resetAt: now + windowMs });
		return;
	}
	if (existing.count >= limit) {
		const seconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
		throw new RateLimitError(`Too many attempts. Try again in ${seconds}s.`);
	}
	existing.count++;
}

/** Test helper. */
export function resetRateLimits(): void {
	buckets.clear();
}
