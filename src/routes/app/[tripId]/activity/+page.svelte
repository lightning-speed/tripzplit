<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const w = $derived(data.workspace);
	const activity = $derived(w.activity);

	function iconForAction(action: string): string {
		if (action.startsWith('expense.')) return 'plus';
		if (action.startsWith('member.')) return 'users';
		if (action.startsWith('stop.')) return 'route';
		if (action.startsWith('trip.')) return 'settings';
		return 'clock';
	}
</script>

<svelte:head>
	<title>Activity · {w.trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page activity-page">
	<header class="page-head">
		<div>
			<a class="back" href={`/app/${w.trip.id}/settings`}>
				<Icon name="back" size={15} /> Settings
			</a>
			<h1>Activity Feed</h1>
			<p>
				An audit log of all updates, expense additions, route changes, and member events on this
				trip.
			</p>
		</div>
	</header>

	<section class="card activity-card">
		{#if activity.length === 0}
			<p class="empty-line">No updates recorded yet.</p>
		{:else}
			<ul class="activity-list">
				{#each activity as item (item.id)}
					<li class="activity-item">
						<span class="activity-icon" aria-hidden="true">
							<Icon name={iconForAction(item.action)} size={16} />
						</span>
						<div class="activity-content">
							<p class="activity-summary">
								<strong>{item.actorName}</strong>
								{item.summary}
							</p>
							<span class="activity-time">
								{formatDate(item.createdAt.slice(0, 10))} at {item.createdAt.slice(11, 16)} UTC
							</span>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</section>

<style>
	.activity-page {
		max-width: 860px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--t3);
		font-size: 0.82rem;
		font-weight: 600;
		text-decoration: none;
		margin-bottom: 8px;
	}

	.back:hover {
		color: var(--acc-t);
	}

	.activity-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 14px;
	}

	.activity-item {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		padding-bottom: 12px;
		border-bottom: 1px dashed var(--line);
	}

	.activity-item:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}

	.activity-icon {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: var(--tint);
		color: var(--acc-t);
		flex: 0 0 auto;
		margin-top: 2px;
	}

	.activity-content {
		display: grid;
		gap: 3px;
		flex: 1;
	}

	.activity-summary {
		font-size: 0.9rem;
		color: var(--t2);
		line-height: 1.4;
	}

	.activity-summary strong {
		color: var(--t1);
	}

	.activity-time {
		font-size: 0.76rem;
		color: var(--t3);
	}

	.empty-line {
		color: var(--t3);
		font-size: 0.9rem;
	}
</style>
