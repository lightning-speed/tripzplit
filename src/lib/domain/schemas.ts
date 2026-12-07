import { z } from 'zod';
import {
	daysBetweenInclusive,
	isValidDateOnly,
	isValidLocalDateTime,
	isValidTimeZone
} from './dates';
import { isSupportedCurrency } from './money';
import { CATEGORIES, TRIP_COVERS, TRAVEL_MODES } from './types';

const dateOnly = z.string().trim().refine(isValidDateOnly, 'Enter a valid date as YYYY-MM-DD');

/** Form values are strings; never stringify an unexpected object into a field. */
const asText = (value: unknown): string =>
	typeof value === 'string'
		? value
		: typeof value === 'number' || typeof value === 'boolean'
			? String(value)
			: '';

const optionalText = (max: number) =>
	z.preprocess(
		(value) => {
			const text = asText(value).trim();
			return text === '' ? null : text;
		},
		z.string().max(max, `Keep this under ${max} characters`).nullable()
	);

const optionalLocalDateTime = z.preprocess(
	(value) => (value === null || value === undefined || value === '' ? null : asText(value)),
	z.string().refine(isValidLocalDateTime, 'Use a valid date and time').nullable()
);

const optionalMinutes = z.preprocess(
	(value) => (value === null || value === undefined || value === '' ? null : Number(value)),
	z.number().int('Duration must be a whole number of minutes').min(0).max(525_600).nullable()
);

const checkbox = z.preprocess(
	(value) => value === true || value === 'true' || value === 'on' || value === 1,
	z.boolean()
);

const version = z.coerce.number().int().min(1);
const id = z.string().trim().min(1).max(36);
const clientRequestId = z
	.string()
	.trim()
	.min(8, 'Invalid request id')
	.max(64)
	.regex(/^[A-Za-z0-9_-]+$/, 'Invalid request id');
const joinCode = z
	.string()
	.trim()
	.toUpperCase()
	.regex(/^[A-Z2-9]{8}$/, 'Join codes are 8 letters and digits');
const displayName = z
	.string()
	.trim()
	.min(1, 'Enter a name')
	.max(60, 'Keep names under 60 characters');

export const createTripSchema = z
	.object({
		name: z.string().trim().min(2, 'Give your trip a name').max(80),
		origin: z.string().trim().min(1, 'Enter the starting point').max(80),
		destination: z.string().trim().min(1, 'Enter the destination').max(80),
		startDate: dateOnly,
		endDate: dateOnly,
		baseCurrency: z.string().trim().refine(isSupportedCurrency, 'Choose a supported currency'),
		timezone: z.string().trim().refine(isValidTimeZone, 'Choose a valid timezone'),
		cover: z.enum(TRIP_COVERS as [string, ...string[]]).default('compass'),
		description: optionalText(280),
		clientRequestId
	})
	.superRefine((value, ctx) => {
		if (value.startDate > value.endDate) {
			ctx.addIssue({
				code: 'custom',
				path: ['endDate'],
				message: 'End date must be after the start date'
			});
		}
		if (daysBetweenInclusive(value.startDate, value.endDate).length > 370) {
			ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Keep trips under a year' });
		}
		if (value.origin.toLowerCase() === value.destination.toLowerCase()) {
			ctx.addIssue({
				code: 'custom',
				path: ['destination'],
				message: 'Origin and destination should be different'
			});
		}
	});

export const tripSettingsSchema = z
	.object({
		version,
		name: z.string().trim().min(2).max(80),
		origin: z.string().trim().min(1).max(80),
		destination: z.string().trim().min(1).max(80),
		startDate: dateOnly,
		endDate: dateOnly,
		timezone: z.string().trim().refine(isValidTimeZone, 'Choose a valid timezone'),
		cover: z.enum(TRIP_COVERS as [string, ...string[]]),
		description: optionalText(280)
	})
	.superRefine((value, ctx) => {
		if (value.startDate > value.endDate) {
			ctx.addIssue({
				code: 'custom',
				path: ['endDate'],
				message: 'End date must be after the start date'
			});
		}
		if (daysBetweenInclusive(value.startDate, value.endDate).length > 370) {
			ctx.addIssue({ code: 'custom', path: ['endDate'], message: 'Keep trips under a year' });
		}
	});

export const joinTripSchema = z.object({
	displayName,
	code: z.string().trim().optional()
});

export const loginSchema = z.object({
	email: z.string().trim().toLowerCase().email('Enter a valid email').max(320),
	password: z.string().min(1, 'Enter your password').max(256),
	next: z.string().optional()
});

export const signupSchema = z.object({
	name: displayName,
	email: z.string().trim().toLowerCase().email('Enter a valid email').max(320),
	password: z.string().min(8, 'Use at least 8 characters').max(256, 'Password is too long')
});

const upiId = z.preprocess(
	(value) => {
		const text = asText(value).trim();
		return text === '' ? null : text;
	},
	z
		.string()
		.max(64, 'Keep the UPI ID under 64 characters')
		.regex(/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/, 'Use a UPI ID like name@bank')
		.nullable()
);

export const profileSchema = z.object({
	displayName,
	defaultCurrency: z
		.string()
		.trim()
		.refine((value) => value === '' || isSupportedCurrency(value), 'Choose a supported currency')
		.optional(),
	upiId: upiId.optional()
});

export const stopCreateSchema = z
	.object({
		name: z.string().trim().min(1, 'Name the stop').max(80),
		afterStopId: id,
		arriveAt: optionalLocalDateTime,
		departAt: optionalLocalDateTime,
		stayMinutes: optionalMinutes,
		notes: optionalText(500),
		modeToNext: z
			.enum(TRAVEL_MODES as [string, ...string[]])
			.nullable()
			.optional()
	})
	.superRefine((value, ctx) => {
		if (value.arriveAt && value.departAt && value.departAt < value.arriveAt) {
			ctx.addIssue({ code: 'custom', path: ['departAt'], message: 'Departure is before arrival' });
		}
	});

export const stopUpdateSchema = z
	.object({
		id,
		version,
		name: z.string().trim().min(1, 'Name the stop').max(80),
		arriveAt: optionalLocalDateTime,
		departAt: optionalLocalDateTime,
		stayMinutes: optionalMinutes,
		notes: optionalText(500),
		modeToNext: z
			.enum(TRAVEL_MODES as [string, ...string[]])
			.nullable()
			.optional()
	})
	.superRefine((value, ctx) => {
		if (value.arriveAt && value.departAt && value.departAt < value.arriveAt) {
			ctx.addIssue({ code: 'custom', path: ['departAt'], message: 'Departure is before arrival' });
		}
	});

export const stopMoveSchema = z.object({
	id,
	version,
	direction: z.enum(['up', 'down'])
});

export const stopDeleteSchema = z.object({ id, version });

export const modeUpdateSchema = z.object({
	id,
	version,
	modeToNext: z.enum(TRAVEL_MODES as [string, ...string[]]).nullable()
});

export const memberNameSchema = z.object({ memberId: id, version, displayName });
export const memberUpiSchema = z.object({ memberId: id, version, upiId });
export const memberRoleSchema = z.object({
	memberId: id,
	version,
	role: z.enum(['admin', 'member'])
});
export const memberLeaveSchema = z.object({ memberId: id, version, leftDate: dateOnly });
export const memberUndoLeaveSchema = z.object({ memberId: id, version });

export const expenseBaseSchema = z
	.object({
		title: z.string().trim().min(1, 'What was it for?').max(100),
		amount: z.string().trim().min(1, 'Enter an amount').max(24),
		// Category is optional in the UI. An empty value falls back to "other".
		category: z.preprocess(
			(value) => (value === '' || value == null ? 'other' : value),
			z.enum(CATEGORIES as unknown as [string, ...string[]])
		),
		expenseDate: dateOnly,
		payerId: id,
		splitType: z.enum(['equal', 'exact']),
		isFixed: checkbox,
		notes: optionalText(500),
		participantIds: z.preprocess(
			(val) =>
				typeof val === 'string'
					? [val]
					: Array.isArray(val)
						? val.filter((id): id is string => typeof id === 'string')
						: [],
			z
				.array(id)
				.min(1, 'Choose at least one person')
				.max(100)
				.refine((ids) => new Set(ids).size === ids.length, 'Duplicate participant')
		),
		exactShares: z.record(z.string(), z.string()).optional()
	})
	.superRefine((value, ctx) => {
		if (value.splitType === 'exact') {
			const shares = value.exactShares ?? {};
			const participantSet = new Set(value.participantIds);
			for (const key of Object.keys(shares)) {
				if (!participantSet.has(key)) {
					ctx.addIssue({
						code: 'custom',
						path: ['exactShares'],
						message: 'Share for an unselected person'
					});
				}
			}
			for (const participantId of value.participantIds) {
				if (!(participantId in shares)) {
					ctx.addIssue({
						code: 'custom',
						path: ['exactShares'],
						message: 'Enter an exact amount for every selected person'
					});
				}
			}
		}
	});

export const expenseCreateSchema = expenseBaseSchema.extend({ clientRequestId });
export const expenseUpdateSchema = expenseBaseSchema.extend({ id, version });

export const expenseDeleteSchema = z.object({ id, version });

export const closeTripSchema = z.object({ version });
export const reopenTripSchema = z.object({ version });
export const regenerateCodeSchema = z.object({ version });
export const profileUpdateSchema = profileSchema;
export const joinCodeSchema = joinCode;

export const settingsDeleteAccountSchema = z.object({
	confirm: z.literal('DELETE', { message: 'Type DELETE to confirm' })
});

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type TripSettingsInput = z.infer<typeof tripSettingsSchema>;
export type StopCreateInput = z.infer<typeof stopCreateSchema>;
export type StopUpdateInput = z.infer<typeof stopUpdateSchema>;
export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;

/** Turn a Zod error into a user-facing summary and per-field messages. */
export function zodError(error: z.ZodError): {
	message: string;
	fields: Record<string, string>;
} {
	const fields: Record<string, string> = {};
	for (const issue of error.issues) {
		const key = issue.path.join('.') || '_form';
		if (!fields[key]) fields[key] = issue.message;
	}
	return {
		message: error.issues[0]?.message ?? 'Please check the form and try again',
		fields
	};
}
