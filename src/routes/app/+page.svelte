<script lang="ts">
	import { formatDateRange } from '#lib/domain/dates';
	import { formatMinor } from '#lib/domain/money';
	import Cover from '#lib/ui/Cover.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const active = $derived(data.trips.filter((entry) => entry.trip.status === 'active'));
	const closed = $derived(data.trips.filter((entry) => entry.trip.status === 'closed'));
</script>

<svelte:head>
	<title>Your trips · tripzplit</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap page">
	<header class="page-head">
		<div>
			<h1>{data.trips.length === 0 ? `Hello, ${data.firstName}` : 'Your trips'}</h1>
			<p>
				{#if data.trips.length === 0}
					Start a trip or join one with an invite code.
				{:else}
					{active.length} active{closed.length > 0 ? `, ${closed.length} closed` : ''}.
				{/if}
			</p>
		</div>
		<div class="row">
			<a class="btn" href="/app/new"><Icon name="plus" size={17} /> New trip</a>
			<a class="btn ghost" href="/join">Join a trip</a>
		</div>
	</header>

	{#if data.trips.length === 0}
		<div class="card empty-card">
			<div class="empty">
				<span class="empty-icon"><Icon name="route" size={26} /></span>
				<h2>No trips yet</h2>
				<p>Create your first trip and share the invite code with the group.</p>
				<div class="row" style="justify-content: center">
					<a class="btn" href="/app/new">Start a trip</a>
					<a class="btn ghost" href="/join">I have a code</a>
				</div>
			</div>
		</div>
	{:else}
		<ul class="trip-grid">
			{#each data.trips as entry (entry.trip.id)}
				<li>
					<a class="trip-card" href={`/app/${entry.trip.id}`}>
						<div class="trip-card-cover">
							<Cover
								cover={entry.trip.cover}
								height={100}
								label={`${entry.trip.name} cover image`}
							/>
							{#if entry.trip.status === 'closed'}
								<span class="status closed">Closed</span>
							{:else if entry.role === 'admin'}
								<span class="status admin">Admin</span>
							{/if}
						</div>
						<div class="trip-card-body">
							<h2>{entry.trip.name}</h2>
							<p class="trip-route">{entry.trip.origin} → {entry.trip.destination}</p>
							<p class="trip-dates">{formatDateRange(entry.trip.startDate, entry.trip.endDate)}</p>
							<div class="trip-card-foot">
								<span>
									{entry.memberCount}
									{entry.memberCount === 1 ? 'traveller' : 'travellers'}
								</span>
								<span class="net" class:pos={entry.myNet > 0} class:neg={entry.myNet < 0}>
									{entry.myNet === 0
										? 'settled'
										: `${entry.myNet > 0 ? 'owed' : 'owes'} ${formatMinor(Math.abs(entry.myNet), entry.trip.baseCurrency)}`}
								</span>
							</div>
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	<div class="sample-line">
		<span>Want to look around first?</span>
		<form method="POST" action="/demo">
			<button class="link-btn" type="submit">Open a sample trip</button>
		</form>
	</div>
</section>

<style>
	.page-head h1 {
		font-size: clamp(1.9rem, 1.5rem + 1.2vw, 2.5rem);
	}

	.empty-card {
		padding: 12px;
	}

	.empty-icon {
		display: grid;
		place-items: center;
		width: 54px;
		height: 54px;
		border-radius: 18px;
		background: var(--tint);
		color: var(--acc-t);
		margin-bottom: 4px;
	}

	.trip-grid {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 16px;
	}

	.trip-card {
		display: flex;
		flex-direction: column;
		height: 100%;
		border: 1px solid color-mix(in srgb, var(--line) 72%, transparent);
		border-radius: 20px;
		background: var(--surf);
		box-shadow: var(--shadow);
		text-decoration: none;
		color: inherit;
		overflow: hidden;
		transition:
			transform 0.18s var(--spr),
			border-color 0.18s var(--e);
	}

	.trip-card:hover {
		transform: translateY(-2px);
		border-color: var(--acc);
		color: inherit;
	}

	.trip-card-cover {
		position: relative;
		width: 100%;
	}

	.trip-card-cover :global(.cover) {
		border-radius: 0;
	}

	.status {
		position: absolute;
		top: 10px;
		right: 10px;
		z-index: 2;
		padding: 3px 9px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--surf) 90%, transparent);
		backdrop-filter: blur(8px);
		font-size: 0.7rem;
		font-weight: 700;
		color: var(--t2);
		text-transform: uppercase;
		letter-spacing: 0.06em;
	}

	.status.admin {
		background: var(--tint2);
		color: var(--acc2-t);
	}

	.status.closed {
		background: var(--bad-tint);
		color: var(--bad);
	}

	.trip-card-body {
		display: grid;
		gap: 6px;
		padding: 16px;
		flex: 1;
	}

	.trip-card h2 {
		font-size: 1.18rem;
	}

	.trip-route {
		color: var(--t2);
		font-size: 0.88rem;
		font-weight: 600;
	}

	.trip-dates {
		color: var(--t3);
		font-size: 0.82rem;
	}

	.trip-card-foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin-top: 12px;
		padding-top: 11px;
		border-top: 1px dashed var(--line);
		font-size: 0.78rem;
		color: var(--t3);
	}

	.net {
		font-weight: 700;
		color: var(--t2);
	}

	.net.pos {
		color: var(--good);
	}

	.net.neg {
		color: var(--bad);
	}

	.sample-line {
		display: flex;
		align-items: baseline;
		gap: 6px;
		justify-content: center;
		margin-top: 34px;
		font-size: 0.84rem;
		color: var(--t3);
	}

	.sample-line form {
		margin: 0;
	}

	.sample-line .link-btn {
		font-size: inherit;
	}

	@media (max-width: 880px) {
		.trip-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (max-width: 560px) {
		.trip-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
