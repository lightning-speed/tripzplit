<script lang="ts">
	import { page } from '$app/state';
	import { formatDateRange } from '#lib/domain/dates';
	import Icon from '#lib/ui/Icon.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const base = $derived(`/app/${data.trip.id}`);
	const tabs = $derived([
		{ href: base, label: 'Overview', match: (path: string) => path === base },
		{
			href: `${base}/expenses`,
			label: 'Expenses',
			match: (path: string) => path.startsWith(`${base}/expenses`)
		},
		{
			href: `${base}/balances`,
			label: 'Settlements',
			match: (path: string) =>
				path.startsWith(`${base}/balances`) || path.startsWith(`${base}/settlements`)
		},
		{
			href: `${base}/members`,
			label: 'Members',
			match: (path: string) => path.startsWith(`${base}/members`)
		},
		{
			href: `${base}/settings`,
			label: 'Settings',
			match: (path: string) => path.startsWith(`${base}/settings`)
		}
	]);
	const path = $derived(page.url.pathname);
</script>

<svelte:head>
	<title>{data.trip.name} · tripzplit</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="wrap trip-head">
	<div class="trip-title">
		<a class="back" href="/app"><Icon name="back" size={15} /> All trips</a>
		<div class="title-row">
			<h1>{data.trip.name}</h1>
			{#if data.trip.status === 'closed'}
				<span class="closed-note">Closed</span>
			{:else if data.isAdmin}
				<span class="admin-note">Admin</span>
			{/if}
		</div>
		<p class="trip-sub">
			{data.trip.origin} → {data.trip.destination} · {formatDateRange(
				data.trip.startDate,
				data.trip.endDate
			)}
		</p>
	</div>
	<div class="trip-aside">
		{#if data.trip.status === 'active'}
			<div class="action-btn-row">
				<a class="btn trip-add" href={`/app/${data.trip.id}/expenses/new`}>
					<Icon name="plus" size={16} /> Add Expense
				</a>
				<a class="btn sec trip-invite" href={`/app/${data.trip.id}/members`}>
					<Icon name="link" size={16} /> Invite
				</a>
			</div>
		{/if}
		<div class="trip-meta">
			<span>{data.members.filter((member) => member.leftAt === null).length} active</span>
			<span class="dot" aria-hidden="true">·</span>
			<span>{data.trip.baseCurrency}</span>
		</div>
	</div>
</div>

<nav class="trip-tabs" aria-label="Trip sections">
	<div class="wrap">
		{#each tabs as tab (tab.href)}
			<a
				href={tab.href}
				class="trip-tab"
				class:tab-settlements={tab.label === 'Settlements'}
				aria-current={tab.match(path) ? 'page' : undefined}
			>
				{#if tab.label === 'Settlements'}
					<span class="settlements-badge">Settlements</span>
				{:else}
					{tab.label}
				{/if}
			</a>
		{/each}
	</div>
</nav>

{@render children()}

<style>
	.trip-head {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: 16px;
		flex-wrap: wrap;
		padding-block: 24px 16px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--t3);
		font-size: 0.8rem;
		font-weight: 600;
		text-decoration: none;
		margin-bottom: 6px;
	}

	.back:hover {
		color: var(--acc-t);
	}

	.title-row {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}

	.title-row h1 {
		font-size: clamp(1.65rem, 1.4rem + 1vw, 2.2rem);
	}

	.closed-note,
	.admin-note {
		font-size: 0.72rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.07em;
	}

	.closed-note {
		color: var(--bad);
	}

	.admin-note {
		color: var(--acc2-t);
	}

	.trip-sub {
		color: var(--t3);
		font-size: 0.9rem;
		margin-top: 4px;
	}

	.trip-aside {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 6px;
		padding-bottom: 4px;
	}

	.action-btn-row {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.trip-meta {
		display: flex;
		align-items: center;
		gap: 7px;
		color: var(--t3);
		font-size: 0.82rem;
		font-weight: 600;
	}

	.dot {
		color: var(--line);
	}

	.trip-tabs {
		position: sticky;
		top: calc(64px + env(safe-area-inset-top));
		z-index: 30;
		background: color-mix(in srgb, var(--bg) 92%, transparent);
		backdrop-filter: blur(12px);
		border-bottom: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
	}

	.trip-tabs .wrap {
		display: flex;
		gap: 2px;
		overflow-x: auto;
		scrollbar-width: none;
	}

	.trip-tabs .wrap::-webkit-scrollbar {
		display: none;
	}

	.trip-tab {
		position: relative;
		padding: 12px 12px 11px;
		color: var(--t3);
		font-size: 0.86rem;
		font-weight: 600;
		text-decoration: none;
		white-space: nowrap;
	}

	.trip-tab:hover {
		color: var(--t1);
	}

	.trip-tab[aria-current='page'] {
		color: var(--acc-t);
	}

	.trip-tab[aria-current='page']::after {
		content: '';
		position: absolute;
		left: 12px;
		right: 12px;
		bottom: -1px;
		height: 2px;
		border-radius: 2px;
		background: var(--acc);
	}

	.trip-tab.tab-settlements {
		padding-block: 8px 7px;
	}

	.settlements-badge {
		display: inline-flex;
		align-items: center;
		padding: 4px 11px;
		border-radius: 6px;
		background: #f59e0b;
		color: #0f172a;
		font-weight: 800;
		font-size: 0.82rem;
		box-shadow: none;
		transition:
			transform 0.16s var(--spr),
			background 0.16s var(--e);
	}

	.trip-tab.tab-settlements:hover .settlements-badge {
		background: #fbbf24;
		transform: translateY(-1px);
	}

	.trip-tab.tab-settlements[aria-current='page'] .settlements-badge {
		background: #eab308;
		color: #000;
		box-shadow: none;
	}

	.trip-tab.tab-settlements[aria-current='page']::after {
		background: #f59e0b;
	}

	@media (max-width: 760px) {
		.trip-head {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			align-items: center;
			column-gap: 12px;
			row-gap: 0;
			padding-block: 18px 12px;
		}
		/* Unwrap the title and aside wrappers so each line can be placed on the
		   grid. Both actions move to one row below the title and the route. */
		.trip-title,
		.trip-aside {
			display: contents;
		}
		.back {
			grid-column: 1;
			grid-row: 1;
			justify-self: start;
		}
		.title-row {
			grid-column: 1;
			grid-row: 2;
		}
		.trip-sub {
			grid-column: 1;
			grid-row: 3;
		}
		.action-btn-row {
			grid-column: 1 / -1;
			grid-row: 4;
			display: flex;
			justify-content: space-between;
			margin-top: 10px;
		}
		.trip-meta {
			display: none;
		}
		.trip-tabs {
			top: calc(58px + env(safe-area-inset-top));
		}
		.trip-tabs .wrap {
			width: 100%;
			padding-inline: 12px;
		}
		.trip-tab {
			padding-inline: 10px;
		}
	}
</style>
