<script lang="ts">
	import { TRIP_COVERS } from '#lib/domain/types';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const w = $derived(data.workspace);
	const trip = $derived(w.trip);
	const isClosed = $derived(trip.status === 'closed');
</script>

<svelte:head>
	<title>Settings · {trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page settings-page">
	<header class="page-head">
		<div>
			<h1>Trip Settings</h1>
			<p>Manage trip metadata, dates, destination details, status, and administration.</p>
		</div>
	</header>

	{#if !w.isAdmin}
		<div class="alert info">
			<Icon name="alert" size={17} />
			<span>Only trip admins can edit trip settings and manage trip status.</span>
		</div>
	{/if}

	<section class="card settings-card">
		<h2>General Information</h2>
		<form method="POST" action="?/update" class="stack">
			<input type="hidden" name="version" value={trip.version} />

			<div class="field">
				<label for="name">Trip Name</label>
				<input
					id="name"
					name="name"
					type="text"
					value={trip.name}
					class="input"
					required
					disabled={!w.isAdmin || isClosed}
				/>
			</div>

			<div class="form-grid">
				<div class="field">
					<label for="origin">Starting Point (Origin)</label>
					<input
						id="origin"
						name="origin"
						type="text"
						value={trip.origin}
						class="input"
						required
						disabled={!w.isAdmin || isClosed}
					/>
				</div>

				<div class="field">
					<label for="destination">Destination</label>
					<input
						id="destination"
						name="destination"
						type="text"
						value={trip.destination}
						class="input"
						required
						disabled={!w.isAdmin || isClosed}
					/>
				</div>

				<div class="field">
					<label for="startDate">Start Date</label>
					<input
						id="startDate"
						name="startDate"
						type="date"
						value={trip.startDate}
						class="input"
						required
						disabled={!w.isAdmin || isClosed}
					/>
				</div>

				<div class="field">
					<label for="endDate">End Date</label>
					<input
						id="endDate"
						name="endDate"
						type="date"
						value={trip.endDate}
						class="input"
						required
						disabled={!w.isAdmin || isClosed}
					/>
				</div>
			</div>

			<div class="field">
				<label for="timezone">Timezone</label>
				<input
					id="timezone"
					name="timezone"
					type="text"
					value={trip.timezone}
					class="input"
					required
					disabled={!w.isAdmin || isClosed}
				/>
			</div>

			<div class="field">
				<label for="cover">Cover Image Style</label>
				<select id="cover" name="cover" class="select" disabled={!w.isAdmin || isClosed}>
					{#each TRIP_COVERS as cover (cover)}
						<option value={cover} selected={trip.cover === cover}>
							{cover.charAt(0).toUpperCase() + cover.slice(1)}
						</option>
					{/each}
				</select>
			</div>

			<div class="field">
				<label for="description">Notes / Description (Optional)</label>
				<textarea
					id="description"
					name="description"
					value={trip.description ?? ''}
					class="textarea"
					placeholder="Add notes about this trip..."
					disabled={!w.isAdmin || isClosed}></textarea>
			</div>

			{#if w.isAdmin && !isClosed}
				<div class="row-end">
					<button type="submit" class="btn">Save Changes</button>
				</div>
			{/if}
		</form>
	</section>

	{#if w.isAdmin}
		<section class="card status-card">
			<h2>Trip Lifecycle Status</h2>
			{#if isClosed}
				<div class="stack-sm">
					<p>This trip was closed. Expenses and route edits are currently locked.</p>
					<form method="POST" action="?/reopen">
						<input type="hidden" name="version" value={trip.version} />
						<button type="submit" class="btn sec">Reopen Trip</button>
					</form>
				</div>
			{:else}
				<div class="stack-sm">
					<p>
						Closing a trip locks all expenses and route stops, generating a permanent settlement
						snapshot.
					</p>
					<form method="POST" action="?/close">
						<input type="hidden" name="version" value={trip.version} />
						<button type="submit" class="btn danger">Close Trip & Lock Settlement</button>
					</form>
				</div>
			{/if}
		</section>

		<section class="card code-card">
			<h2>Invite Code Settings</h2>
			<p class="card-sub">Current invite code: <strong>{trip.joinCode}</strong></p>
			<form method="POST" action="?/regenerateCode" class="row-end">
				<input type="hidden" name="version" value={trip.version} />
				<button type="submit" class="btn ghost sm">Regenerate Invite Code</button>
			</form>
		</section>
	{/if}

	<section class="card route-link-card">
		<div class="row-between">
			<div>
				<h2>Trip Route & Stops</h2>
				<p class="card-sub" style="margin-bottom: 0">
					Manage stops, intermediate waypoints, travel modes, and itinerary schedule.
				</p>
			</div>
			<a href={`/app/${trip.id}/route`} class="btn ghost sm">
				<Icon name="route" size={16} /> Manage Route
			</a>
		</div>
	</section>

	<section class="card activity-link-card">
		<div class="row-between">
			<div>
				<h2>Trip Activity Log</h2>
				<p class="card-sub" style="margin-bottom: 0">
					View all updates, member joins, and expense activity on this trip.
				</p>
			</div>
			<a href={`/app/${trip.id}/activity`} class="btn ghost sm">
				<Icon name="clock" size={16} /> View Activity Feed
			</a>
		</div>
	</section>
</section>

<style>
	.settings-page {
		max-width: 760px;
		display: grid;
		gap: 16px;
	}

	.settings-card h2,
	.status-card h2,
	.code-card h2 {
		font-size: 1.1rem;
		margin-bottom: 14px;
	}

	.row-end {
		display: flex;
		justify-content: flex-end;
		margin-top: 10px;
	}

	.card-sub {
		color: var(--t3);
		font-size: 0.9rem;
		margin-bottom: 10px;
	}
</style>
