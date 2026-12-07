import { describe, expect, it } from 'vitest';
import { redirect } from '@sveltejs/kit';
import { AppError, toAppError } from './errors';

describe('toAppError', () => {
	it('re-throws SvelteKit redirect exceptions', () => {
		try {
			redirect(303, '/app');
		} catch (error) {
			expect(() => toAppError(error)).toThrow();
		}
	});

	it('preserves AppError instances', () => {
		const original = new AppError(403, 'Forbidden action');
		const result = toAppError(original);
		expect(result).toBe(original);
		expect(result.status).toBe(403);
		expect(result.message).toBe('Forbidden action');
	});

	it('converts unknown errors to 500 AppError', () => {
		const result = toAppError(new Error('Database exploded'));
		expect(result.status).toBe(500);
		expect(result.message).toBe('Something went wrong on our side. Please try again.');
	});
});
