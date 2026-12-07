<script lang="ts">
	import { formatMinor } from '#lib/domain/money';
	import { CATEGORY_LABELS, type CategoryTotal } from '#lib/domain/types';
	import Money from './Money.svelte';

	let { categories, currency }: { categories: CategoryTotal[]; currency: string } = $props();

	const total = $derived(categories.reduce((sum, entry) => sum + entry.amount, 0));
	const visible = $derived(categories.filter((entry) => entry.amount > 0));
	const colors: Record<string, string> = {
		stay: 'var(--acc)',
		food: 'var(--acc2)',
		transport: 'var(--warn)',
		activities: 'hsl(calc(var(--h) - 28) 62% 58%)',
		shopping: 'var(--bad)',
		other: 'var(--t3)'
	};
	const gradient = $derived.by(() => {
		if (total === 0) return 'conic-gradient(var(--chip) 0 100%)';
		let cursor = 0;
		const stops: string[] = [];
		for (const entry of visible) {
			const start = cursor;
			cursor += (entry.amount / total) * 100;
			stops.push(`${colors[entry.category] ?? 'var(--t3)'} ${start}% ${cursor}%`);
		}
		return `conic-gradient(${stops.join(', ')})`;
	});
	const percent = (amount: number) => (total === 0 ? 0 : Math.round((amount / total) * 100));
</script>

<figure class="donut-wrap">
	<div class="donut" style="background: {gradient}" role="img" aria-label="Spending by category">
		<span class="donut-hole">
			<span class="donut-label">Total</span>
			<span class="donut-total"><Money amount={total} {currency} showDecimals={false} /></span>
		</span>
	</div>
	<figcaption class="legend">
		{#if total === 0}
			<p class="muted small">No expenses yet.</p>
		{:else}
			<ul>
				{#each visible as entry (entry.category)}
					<li>
						<i style="background: {colors[entry.category]}" aria-hidden="true"></i>
						<span class="cat">{CATEGORY_LABELS[entry.category]}</span>
						<span class="val">{formatMinor(entry.amount, currency, { showDecimals: false })}</span>
						<span class="pct">{percent(entry.amount)}%</span>
					</li>
				{/each}
			</ul>
		{/if}
	</figcaption>
</figure>

<style>
	.donut-wrap {
		display: flex;
		align-items: center;
		gap: 26px;
		flex-wrap: wrap;
		margin: 0;
	}

	.donut {
		position: relative;
		width: 168px;
		height: 168px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		flex: 0 0 auto;
		box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--line) 60%, transparent);
	}

	.donut-hole {
		display: grid;
		place-items: center;
		gap: 2px;
		width: 104px;
		height: 104px;
		border-radius: 50%;
		background: var(--surf);
		text-align: center;
		padding: 10px;
	}

	.donut-label {
		font-size: 0.7rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--t3);
	}

	.donut-total {
		font-size: 0.95rem;
		font-weight: 700;
		color: var(--t1);
		overflow-wrap: anywhere;
	}

	.legend {
		flex: 1 1 220px;
		min-width: 200px;
	}

	.legend ul {
		display: grid;
		gap: 8px;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.legend li {
		display: grid;
		grid-template-columns: 10px 1fr auto auto;
		align-items: center;
		gap: 9px;
		font-size: 0.85rem;
	}

	.legend i {
		width: 10px;
		height: 10px;
		border-radius: 3px;
	}

	.cat {
		color: var(--t2);
		font-weight: 600;
	}

	.val {
		color: var(--t1);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.pct {
		color: var(--t3);
		font-size: 0.78rem;
		font-variant-numeric: tabular-nums;
		width: 34px;
		text-align: right;
	}
</style>
