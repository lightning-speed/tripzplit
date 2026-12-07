import { randomInt, randomUUID } from 'node:crypto';

/** Unambiguous join-code alphabet: no 0/O, 1/I/L. */
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const JOIN_CODE_LENGTH = 8;

export function generateJoinCode(): string {
	let code = '';
	for (let i = 0; i < JOIN_CODE_LENGTH; i++) {
		code += JOIN_CODE_ALPHABET[randomInt(0, JOIN_CODE_ALPHABET.length)];
	}
	return code;
}

/** Appwrite row IDs allow UUIDs (36 chars). */
export function newRowId(prefix: string): string {
	const id = randomUUID(); // 36 chars, hyphens allowed
	// Keep a readable prefix while staying inside the 36-char limit.
	return `${prefix}${id.slice(prefix.length)}`;
}

export function newClientRequestId(scope: string): string {
	return `${scope}-${randomUUID()}`;
}
