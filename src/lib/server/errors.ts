import type { AppwriteException } from 'node-appwrite';
import { isRedirect } from '@sveltejs/kit';

type FieldErrors = Record<string, string>;

/** An expected, user-facing failure. Never leaks internal details. */
export class AppError extends Error {
	readonly status: number;
	readonly code: string;
	readonly fields?: FieldErrors;

	constructor(
		status: number,
		message: string,
		options: { code?: string; fields?: FieldErrors } = {}
	) {
		super(message);
		this.name = 'AppError';
		this.status = status;
		this.code = options.code ?? 'app_error';
		this.fields = options.fields;
	}
}

export class ValidationError extends AppError {
	constructor(message: string, fields?: FieldErrors) {
		super(400, message, { code: 'validation', fields });
		this.name = 'ValidationError';
	}
}

export class UnauthorizedError extends AppError {
	constructor(message = 'Please sign in to continue.') {
		super(401, message, { code: 'unauthorized' });
		this.name = 'UnauthorizedError';
	}
}

export class ForbiddenError extends AppError {
	constructor(message = 'You do not have permission to do that.') {
		super(403, message, { code: 'forbidden' });
		this.name = 'ForbiddenError';
	}
}

export class NotFoundError extends AppError {
	constructor(message = 'We could not find that.') {
		super(404, message, { code: 'not_found' });
		this.name = 'NotFoundError';
	}
}

export class ConflictError extends AppError {
	readonly retryable: boolean;

	constructor(
		message = 'Someone else changed this first. Refresh and try again.',
		retryable = false
	) {
		super(409, message, { code: 'conflict' });
		this.name = 'ConflictError';
		this.retryable = retryable;
	}
}

export class RateLimitError extends AppError {
	constructor(message = 'Too many attempts. Wait a moment and try again.') {
		super(429, message, { code: 'rate_limited' });
		this.name = 'RateLimitError';
	}
}

export function isAppError(error: unknown): error is AppError {
	return error instanceof AppError;
}

function isAppwriteException(error: unknown): error is AppwriteException {
	return (
		typeof error === 'object' &&
		error !== null &&
		'code' in error &&
		typeof (error as { code?: unknown }).code === 'number'
	);
}

export function isNotFound(error: unknown): boolean {
	return isAppwriteException(error) && error.code === 404;
}

export function isUniqueConflict(error: unknown): boolean {
	if (!isAppwriteException(error)) return false;
	return (
		error.code === 409 ||
		error.type === 'row_already_exists' ||
		error.type === 'document_already_exists' ||
		/already exists|duplicate|unique/i.test(error.message ?? '')
	);
}

export function isTransactionConflict(error: unknown): boolean {
	return isAppwriteException(error) && error.type === 'transaction_conflict';
}

/** Turn an unknown error into a safe AppError. Logs the original server-side. */
export function toAppError(error: unknown, context = 'request'): AppError {
	// eslint-disable-next-line @typescript-eslint/only-throw-error -- redirect() throws a SvelteKit object, not an Error instance
	if (isRedirect(error)) throw error;
	if (isAppError(error)) return error;
	if (isAppwriteException(error)) {
		switch (error.code) {
			case 401:
				return new UnauthorizedError('Your session has expired. Please sign in again.');
			case 403:
				return new ForbiddenError();
			case 404:
				return new NotFoundError();
			case 409:
				return new ConflictError();
			case 429:
				return new RateLimitError();
			default:
				console.error(`[${context}] Appwrite error`, error.code, error.type, error.message);
				return new AppError(502, 'The backend is having a moment. Please try again.');
		}
	}
	console.error(`[${context}] Unexpected error`, error);
	return new AppError(500, 'Something went wrong on our side. Please try again.');
}

export function describeError(error: unknown): {
	status: number;
	message: string;
	fields?: FieldErrors;
} {
	const appError = toAppError(error);
	return { status: appError.status, message: appError.message, fields: appError.fields };
}
