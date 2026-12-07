import { nowIso } from '#lib/domain/dates';
import { stableHash } from '#lib/domain/money';
import type { Profile } from '#lib/domain/types';
import type { SessionUser } from '#lib/server/auth';
import { isUniqueConflict } from '#lib/server/errors';
import { newRowId } from '#lib/server/ids';
import type { DataStore } from '#lib/server/repositories/types';
import { displayNameFor, retryableConflict, withConflictRetry } from './common';

/** Every authenticated user gets one profile row; safe to call on every request. */
export async function ensureProfile(store: DataStore, user: SessionUser): Promise<Profile> {
	const existing = await store.profiles.getByUserId(user.id);
	if (existing) return existing;

	const profile: Profile = {
		id: newRowId('pr'),
		userId: user.id,
		displayName: displayNameFor(user),
		email: user.email || null,
		defaultCurrency: null,
		avatarHue: stableHash(user.id) % 360,
		upiId: null,
		version: 1,
		createdAt: nowIso(),
		updatedAt: nowIso()
	};

	try {
		return await store.profiles.create(profile);
	} catch (error) {
		// Two tabs can race the first request. The unique userId index decides;
		// the loser simply reads the winner's row.
		if (isUniqueConflict(error)) {
			const raced = await store.profiles.getByUserId(user.id);
			if (raced) return raced;
		}
		throw error;
	}
}

export interface ProfileUpdate {
	displayName: string;
	defaultCurrency?: string | null;
	upiId?: string | null;
}

export async function updateProfile(
	store: DataStore,
	user: SessionUser,
	input: ProfileUpdate
): Promise<Profile> {
	await ensureProfile(store, user);
	const displayName = input.displayName.trim();
	const patch: Partial<Pick<Profile, 'displayName' | 'defaultCurrency' | 'upiId'>> = {
		displayName
	};
	if (input.defaultCurrency !== undefined) {
		patch.defaultCurrency = input.defaultCurrency?.trim()
			? input.defaultCurrency.toUpperCase()
			: null;
	}
	if (input.upiId !== undefined) {
		patch.upiId = input.upiId?.trim() ? input.upiId.trim() : null;
	}

	// The profile is the source of truth for a person's name. Every trip keeps
	// a local copy for per-trip overrides, so rename only the copies that still
	// carry the previous global name. Profile + memberships change as one
	// transaction; a concurrent edit retries the whole read-modify-write.
	return withConflictRetry(() =>
		store.transaction(async (tx) => {
			const profile = await tx.profiles.getByUserId(user.id);
			if (!profile) throw retryableConflict('Your profile is being created. Please try again.');
			const updated = await tx.profiles.update(profile.id, profile.version, patch);
			if (!updated) throw retryableConflict('Profile changed. Please save again.');

			if (displayName !== profile.displayName) {
				const memberships = await tx.members.listByUser(user.id);
				for (const member of memberships) {
					if (member.displayName !== profile.displayName) continue;
					const renamed = await tx.members.update(member.id, member.version, { displayName });
					if (!renamed) throw retryableConflict('Membership changed. Please save again.');
				}
			}
			return updated;
		})
	);
}
