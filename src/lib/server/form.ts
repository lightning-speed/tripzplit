import { fail, type Cookies } from '@sveltejs/kit';
import type { z } from 'zod';
import { zodError } from '#lib/domain/schemas';
import { AppError, toAppError } from './errors';
import { setFlash } from './flash';

/**
 * Form handling shared by every action. The raw string map is kept so a failed
 * submission can be rendered back with everything the person typed, while zod
 * turns it into typed, trimmed domain input.
 */
export type ActionValues = Record<string, string | string[] | Record<string, string>>;

export class FormError extends AppError {
	readonly values: ActionValues;
	constructor(message: string, fields: Record<string, string>, values: ActionValues) {
		super(400, message, { code: 'validation', fields });
		this.name = 'FormError';
		this.values = values;
	}
}

export async function readForm(request: Request): Promise<ActionValues> {
	const form = await request.formData();
	const values: ActionValues = {};
	for (const [key, value] of form.entries()) {
		if (typeof value !== 'string') continue;
		if (key.startsWith('$')) continue;
		const existing = values[key];
		if (existing === undefined) {
			values[key] = value;
		} else if (Array.isArray(existing)) {
			existing.push(value);
		} else if (typeof existing === 'string') {
			values[key] = [existing, value];
		}
	}
	if (typeof values.participantIds === 'string') {
		values.participantIds = [values.participantIds];
	} else if (values.participantIds === undefined) {
		values.participantIds = [];
	}
	const exact: Record<string, string> = {};
	for (const key of Object.keys(values)) {
		if (!key.startsWith('share_')) continue;
		const value = values[key];
		if (typeof value === 'string') exact[key.slice('share_'.length)] = value;
		else if (Array.isArray(value)) exact[key.slice('share_'.length)] = value[0] ?? '';
		delete values[key];
	}
	if (Object.keys(exact).length > 0) values.exactShares = exact;
	return values;
}

export async function parseAction<T>(
	schema: z.ZodType<T>,
	request: Request
): Promise<{ data: T; values: ActionValues }> {
	const values = await readForm(request);
	return parseValues(schema, values);
}

export function parseValues<T>(
	schema: z.ZodType<T>,
	values: ActionValues
): { data: T; values: ActionValues } {
	const result = schema.safeParse(values);
	if (!result.success) {
		const { message, fields } = zodError(result.error);
		throw new FormError(message, fields, values);
	}
	return { data: result.data, values };
}

/** Turn any thrown error into a `fail(...)` result, without swallowing redirects. */
export function failure(error: unknown, values: ActionValues = {}) {
	if (error instanceof FormError) {
		return fail(400, {
			message: error.message,
			fields: error.fields ?? {},
			values: error.values,
			code: error.code
		});
	}
	// Redirects and thrown HTTP errors must propagate to SvelteKit.
	if (error && typeof error === 'object' && 'status' in error && !(error instanceof AppError)) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error -- SvelteKit errors are plain objects with a status
		throw error;
	}
	const appError = toAppError(error);
	return fail(appError.status, {
		message: appError.message,
		fields: appError.fields ?? {},
		values,
		code: appError.code
	});
}

/** Show a one-shot success toast on the page we redirect to. */
export function flashAndRedirect(cookies: Cookies, location: string, message: string): never {
	setFlash(cookies, { type: 'success', message });
	// eslint-disable-next-line @typescript-eslint/only-throw-error -- SvelteKit redirects are thrown objects with a status
	throw redirectTo(location);
}

import { redirect } from '@sveltejs/kit';
function redirectTo(location: string): never {
	redirect(303, location);
}

/** Safely recover a single text field from raw form values. */
export function textValue(value: ActionValues[string] | undefined): string {
	return typeof value === 'string' ? value : '';
}
