<script lang="ts">
	import { page } from '$app/state';
	import { formatDate } from '#lib/domain/dates';
	import { formatMinor } from '#lib/domain/money';
	import Avatar from '#lib/ui/Avatar.svelte';
	import CopyButton from '#lib/ui/CopyButton.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Money from '#lib/ui/Money.svelte';
	import { shareLink } from '#lib/ui/upi';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const w = $derived(data.workspace);
	const currency = $derived(w.trip.baseCurrency);
	const activeMembers = $derived(w.membersWithTotals.filter((m) => m.leftAt === null));
	const leftMembers = $derived(w.membersWithTotals.filter((m) => m.leftAt !== null));
	const me = $derived(w.member);
	const joinUrl = $derived(shareLink(page.url.origin, w.trip.joinCode));
	const todayDate = $derived(new Date().toISOString().slice(0, 10));

	let editingSelfName = $state(false);
	let editingSelfUpi = $state(false);
	let leavingMemberId = $state<string | null>(null);
</script>

<svelte:head>
	<title>Members · {w.trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page members-page">
	<header class="page-head">
		<div>
			<h1>Group Members</h1>
			<p>
				Manage travellers, update display names, set up UPI payment IDs, and invite others to join.
			</p>
		</div>
	</header>

	<section class="card invite-card">
		<div class="card-heading">
			<h2>Invite Link</h2>
			<CopyButton
				class="pill acc code-copy"
				text={w.trip.joinCode}
				label={`Code: ${w.trip.joinCode}`}
				copiedLabel="Code copied"
			/>
		</div>
		<p class="card-sub">Share this link with friends so they can join the trip instantly:</p>
		<div class="invite-row">
			<input type="text" readonly value={joinUrl} class="input mono" />
			<CopyButton text={joinUrl} label="Copy invite link" />
		</div>
		{#if w.isAdmin}
			<form method="POST" action="?/regenerateCode" class="regen-form">
				<input type="hidden" name="version" value={w.trip.version} />
				<button type="submit" class="link-btn small">Regenerate invite code</button>
			</form>
		{/if}
	</section>

	{#if w.isAdmin && w.trip.status === 'active'}
		<section class="card add-member-card">
			<h2>Add Member to Trip</h2>
			<p class="card-sub">
				Add a traveller directly to the group so expenses can be logged for them immediately:
			</p>
			<form method="POST" action="?/addMember" class="add-member-form">
				<div class="form-grid">
					<div class="field">
						<label for="add-displayName">Member Name</label>
						<input
							id="add-displayName"
							type="text"
							name="displayName"
							placeholder="e.g. Rahul"
							class="input"
							required
							maxlength="60"
						/>
					</div>
					<div class="field">
						<label for="add-upiId">UPI ID <span class="muted">(optional)</span></label>
						<input
							id="add-upiId"
							type="text"
							name="upiId"
							placeholder="e.g. rahul@upi"
							class="input"
						/>
					</div>
				</div>
				<div class="row-end">
					<button type="submit" class="btn">
						<Icon name="plus" size={16} /> Add Member
					</button>
				</div>
			</form>
		</section>
	{/if}

	<section class="card self-card">
		<h2>Your Profile on this Trip</h2>
		<div class="self-grid">
			<div class="self-item">
				<span class="label">Display Name</span>
				{#if editingSelfName}
					<form method="POST" action="?/updateName" class="inline-form">
						<input type="hidden" name="memberId" value={me.id} />
						<input type="hidden" name="version" value={me.version} />
						<input
							type="text"
							name="displayName"
							value={me.displayName}
							class="input"
							required
							maxlength="60"
						/>
						<button type="submit" class="btn sm">Save</button>
						<button type="button" class="btn ghost sm" onclick={() => (editingSelfName = false)}>
							Cancel
						</button>
					</form>
				{:else}
					<div class="row">
						<strong>{me.displayName}</strong>
						<button type="button" class="btn ghost sm" onclick={() => (editingSelfName = true)}>
							<Icon name="edit" size={14} /> Edit
						</button>
					</div>
				{/if}
			</div>

			<div class="self-item">
				<span class="label">UPI ID (for receiving payments)</span>
				{#if editingSelfUpi}
					<form method="POST" action="?/updateUpi" class="inline-form">
						<input type="hidden" name="memberId" value={me.id} />
						<input type="hidden" name="version" value={me.version} />
						<input
							type="text"
							name="upiId"
							value={me.upiId ?? ''}
							placeholder="e.g. name@upi"
							class="input"
						/>
						<button type="submit" class="btn sm">Save</button>
						<button type="button" class="btn ghost sm" onclick={() => (editingSelfUpi = false)}>
							Cancel
						</button>
					</form>
				{:else}
					<div class="row">
						<span>{me.upiId ? me.upiId : 'No UPI ID set'}</span>
						<button type="button" class="btn ghost sm" onclick={() => (editingSelfUpi = true)}>
							<Icon name="edit" size={14} />
							{me.upiId ? 'Change' : 'Add UPI ID'}
						</button>
					</div>
				{/if}
			</div>
		</div>
	</section>

	<section class="card members-list-card">
		<h2>Active Members ({activeMembers.length})</h2>
		<ul class="member-list">
			{#each activeMembers as member (member.id)}
				<li class="member-item">
					<div class="member-info">
						<Avatar name={member.displayName} size="lg" />
						<div class="member-details">
							<div class="row">
								<h3>{member.displayName}</h3>
								{#if member.id === me.id}
									<span class="pill acc">You</span>
								{/if}
								{#if member.role === 'admin'}
									<span class="pill acc2">Admin</span>
								{:else}
									<span class="pill">Member</span>
								{/if}
							</div>
							<p class="muted small">
								Joined {formatDate(member.joinedAt.slice(0, 10))}
								{#if member.upiId}
									· UPI: {member.upiId}
								{/if}
							</p>
						</div>
					</div>

					<div class="member-stats">
						<div>
							<span class="stat-lbl">Paid</span>
							<span class="stat-val">
								{formatMinor(member.paid, currency, { showDecimals: false })}
							</span>
						</div>
						<div>
							<span class="stat-lbl">Share</span>
							<span class="stat-val">
								{formatMinor(member.consumed, currency, { showDecimals: false })}
							</span>
						</div>
						<div>
							<span class="stat-lbl">Balance</span>
							<span class="stat-val {member.net > 0 ? 'pos' : member.net < 0 ? 'neg' : ''}">
								{member.net > 0 ? 'owed ' : member.net < 0 ? 'owes ' : ''}
								<Money amount={Math.abs(member.net)} {currency} />
							</span>
						</div>
					</div>

					{#if w.isAdmin && w.trip.status === 'active'}
						<div class="admin-actions">
							{#if member.id !== me.id}
								<form method="POST" action="?/updateRole" class="inline">
									<input type="hidden" name="memberId" value={member.id} />
									<input type="hidden" name="version" value={member.version} />
									<input
										type="hidden"
										name="role"
										value={member.role === 'admin' ? 'member' : 'admin'}
									/>
									<button type="submit" class="btn ghost sm">
										{member.role === 'admin' ? 'Make Member' : 'Make Admin'}
									</button>
								</form>

								{#if leavingMemberId === member.id}
									<form method="POST" action="?/markLeft" class="leave-form">
										<input type="hidden" name="memberId" value={member.id} />
										<input type="hidden" name="version" value={member.version} />
										<input
											type="date"
											name="leftDate"
											value={todayDate}
											class="input sm"
											required
										/>
										<button type="submit" class="btn danger sm">Confirm Leave</button>
										<button
											type="button"
											class="btn ghost sm"
											onclick={() => (leavingMemberId = null)}
										>
											Cancel
										</button>
									</form>
								{:else}
									<button
										type="button"
										class="btn ghost sm danger-btn"
										onclick={() => (leavingMemberId = member.id)}
									>
										Mark Left
									</button>
								{/if}
							{/if}
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	</section>

	{#if leftMembers.length > 0}
		<section class="card members-list-card left-card">
			<h2>Inactive / Left Members ({leftMembers.length})</h2>
			<ul class="member-list">
				{#each leftMembers as member (member.id)}
					<li class="member-item left">
						<div class="member-info">
							<Avatar name={member.displayName} size="lg" />
							<div class="member-details">
								<div class="row">
									<h3>{member.displayName}</h3>
									<span class="pill warn">
										Left on {formatDate(member.leftAt?.slice(0, 10) ?? '')}
									</span>
								</div>
								<p class="muted small">
									Joined {formatDate(member.joinedAt.slice(0, 10))}
								</p>
							</div>
						</div>

						<div class="member-stats">
							<div>
								<span class="stat-lbl">Paid</span>
								<span class="stat-val">
									{formatMinor(member.paid, currency, { showDecimals: false })}
								</span>
							</div>
							<div>
								<span class="stat-lbl">Share</span>
								<span class="stat-val">
									{formatMinor(member.consumed, currency, { showDecimals: false })}
								</span>
							</div>
							<div>
								<span class="stat-lbl">Balance</span>
								<span class="stat-val {member.net > 0 ? 'pos' : member.net < 0 ? 'neg' : ''}">
									<Money amount={Math.abs(member.net)} {currency} />
								</span>
							</div>
						</div>

						{#if (w.isAdmin || member.id === me.id) && w.trip.status === 'active'}
							<form method="POST" action="?/undoLeave" class="admin-actions">
								<input type="hidden" name="memberId" value={member.id} />
								<input type="hidden" name="version" value={member.version} />
								<button type="submit" class="btn sec sm">Reactivate Member</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</section>

<style>
	.members-page {
		max-width: 860px;
		display: grid;
		gap: 16px;
	}

	.card-heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 8px;
	}

	:global(.code-copy) {
		border: 0;
		cursor: pointer;
		min-height: 34px;
		transition:
			filter 0.18s var(--e),
			transform 0.18s var(--spr);
	}

	:global(.code-copy:hover) {
		filter: brightness(0.96);
		transform: translateY(-1px);
	}

	.add-member-card h2 {
		font-size: 1.1rem;
		margin-bottom: 4px;
	}

	.row-end {
		display: flex;
		justify-content: flex-end;
		margin-top: 10px;
	}

	.invite-row {
		display: flex;
		gap: 8px;
		margin-top: 10px;
	}

	.invite-row input {
		flex: 1;
	}

	.regen-form {
		margin-top: 8px;
	}

	.self-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 16px;
		margin-top: 12px;
	}

	.self-item {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		border-radius: 14px;
		background: var(--chip);
	}

	.inline-form {
		display: flex;
		gap: 6px;
		align-items: center;
		flex-wrap: wrap;
	}

	.inline-form input {
		flex: 1;
		min-width: 140px;
	}

	.member-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 16px;
	}

	.member-item {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding-bottom: 16px;
		border-bottom: 1px solid var(--line);
	}

	.member-item:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}

	.member-info {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.member-details h3 {
		font-size: 1.05rem;
	}

	.member-stats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
		padding: 10px 14px;
		background: var(--chip);
		border-radius: 12px;
	}

	.stat-lbl {
		display: block;
		font-size: 0.7rem;
		font-weight: 700;
		text-transform: uppercase;
		color: var(--t3);
	}

	.stat-val {
		font-weight: 700;
		font-size: 0.92rem;
		color: var(--t1);
	}

	.stat-val.pos {
		color: var(--good);
	}

	.stat-val.neg {
		color: var(--bad);
	}

	.admin-actions {
		display: flex;
		gap: 8px;
		align-items: center;
		flex-wrap: wrap;
	}

	.leave-form {
		display: flex;
		gap: 6px;
		align-items: center;
		flex-wrap: wrap;
	}

	.leave-form input[type='date'] {
		padding: 5px 8px;
		font-size: 0.8rem;
	}

	.danger-btn {
		color: var(--bad);
	}

	@media (max-width: 640px) {
		.self-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
