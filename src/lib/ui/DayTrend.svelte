<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { formatMinor } from '#lib/domain/money';
	import type { DayTotal } from '#lib/domain/types';

	let { days, currency, startDate }: { days: DayTotal[]; currency: string; startDate: string } =
		$props();

	const max = $derived(Math.max(1, ...days.map((day) => day.amount)));
	const step = $derived(days.length <= 8 ? 1 : Math.ceil(days.length / 7));
	const showLabel = (index: number) =>
		index === 0 || index === days.length - 1 || index % step === 0;
</script>

<figure class="trend">
	<div class="plot" role="img" aria-label="Daily spending across the trip">
		{#each days as day, index (day.date)}
			<div
				class="bar-col"
				title="{formatDate(day.date, {
					weekday: 'short',
					day: 'numeric',
					month: 'short'
				})}: {formatMinor(day.amount, currency)}"
			>
				<span class="bar-value">
					{day.amount > 0 ? formatMinor(day.amount, currency, { showDecimals: false }) : ''}
				</span>
				<span
					class="bar"
					class:zero={day.amount === 0}
					style="height: {Math.max(day.amount > 0 ? 6 : 2, (day.amount / max) * 100)}%"
				></span>
				<span class="bar-day">
					{showLabel(index) ? formatDate(day.date, { day: 'numeric', month: 'short' }) : ''}
				</span>
			</div>
		{/each}
	</div>
	<figcaption class="muted small">
		Every calendar day between {formatDate(startDate)} and the trip end is shown, including zero-spend
		days.
	</figcaption>
</figure>

<style>
	.trend {
		margin: 0;
		display: grid;
		gap: 8px;
	}

	.plot {
		display: flex;
		align-items: flex-end;
		gap: 5px;
		min-height: 170px;
		padding-top: 22px;
	}

	.bar-col {
		flex: 1 1 0;
		min-width: 0;
		height: 150px;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		align-items: center;
		gap: 5px;
	}

	.bar {
		width: min(100%, 34px);
		border-radius: 7px 7px 4px 4px;
		background: linear-gradient(180deg, var(--acc), color-mix(in srgb, var(--acc) 55%, var(--a2)));
		transition: height 0.45s var(--e);
		min-height: 2px;
	}

	.bar.zero {
		background: var(--chip);
	}

	.bar-value {
		font-size: 0.63rem;
		font-weight: 700;
		color: var(--t3);
		white-space: nowrap;
		overflow: hidden;
		max-width: 100%;
		text-overflow: ellipsis;
		height: 14px;
	}

	.bar-day {
		font-size: 0.64rem;
		color: var(--t3);
		white-space: nowrap;
		height: 14px;
	}

	@media (max-width: 640px) {
		.bar-value {
			display: none;
		}
		.plot {
			padding-top: 0;
		}
	}
</style>
