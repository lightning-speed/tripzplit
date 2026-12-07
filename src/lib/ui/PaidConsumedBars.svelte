<script lang="ts">
	import { formatMinor } from '#lib/domain/money';
	import Money from './Money.svelte';

	let {
		rows,
		currency
	}: {
		rows: Array<{ name: string; paid: number; consumed: number; net: number; isYou?: boolean }>;
		currency: string;
	} = $props();

	const max = $derived(Math.max(1, ...rows.flatMap((row) => [row.paid, row.consumed])));
</script>

<figure class="bars">
	<div class="legend" aria-hidden="true">
		<span><i class="key paid"></i> Paid</span>
		<span><i class="key consumed"></i> Their share</span>
	</div>
	<div class="rows">
		{#each rows as row (row.name)}
			<div class="bar-row">
				<div class="bar-label">
					<span>{row.name}{row.isYou ? ' (you)' : ''}</span>
					<span class="net {row.net > 0 ? 'pos' : row.net < 0 ? 'neg' : ''}">
						{row.net > 0 ? 'is owed' : row.net < 0 ? 'owes' : 'settled'}
						<Money amount={Math.abs(row.net)} {currency} />
					</span>
				</div>
				<div class="track" title="Paid {formatMinor(row.paid, currency)}">
					<span class="fill paid" style="width: {(row.paid / max) * 100}%"></span>
				</div>
				<div class="track" title="Share {formatMinor(row.consumed, currency)}">
					<span class="fill consumed" style="width: {(row.consumed / max) * 100}%"></span>
				</div>
			</div>
		{/each}
	</div>
	<figcaption class="sr-only">
		Paid compared with each person's share, in {currency}.
	</figcaption>
</figure>

<style>
	.bars {
		margin: 0;
		display: grid;
		gap: 14px;
	}

	.legend {
		display: flex;
		gap: 16px;
		font-size: 0.8rem;
		color: var(--t3);
		font-weight: 600;
	}

	.key {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 3px;
		margin-right: 6px;
		vertical-align: -1px;
	}

	.key.paid {
		background: var(--acc);
	}

	.key.consumed {
		background: var(--a2);
	}

	.rows {
		display: grid;
		gap: 13px;
	}

	.bar-row {
		display: grid;
		gap: 5px;
	}

	.bar-label {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
		font-size: 0.86rem;
		font-weight: 600;
		color: var(--t2);
	}

	.net {
		font-size: 0.8rem;
		color: var(--t3);
		display: inline-flex;
		gap: 4px;
		align-items: baseline;
	}

	.net.pos {
		color: var(--good);
	}

	.net.neg {
		color: var(--bad);
	}

	.track {
		height: 8px;
		border-radius: 999px;
		background: var(--chip);
		overflow: hidden;
	}

	.fill {
		display: block;
		height: 100%;
		border-radius: 999px;
		transition: width 0.5s var(--e);
	}

	.fill.paid {
		background: linear-gradient(90deg, var(--acc), color-mix(in srgb, var(--acc) 70%, var(--acc2)));
	}

	.fill.consumed {
		background: var(--a2);
	}
</style>
