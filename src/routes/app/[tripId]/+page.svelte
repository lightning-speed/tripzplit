<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { CATEGORY_EMOJI } from '#lib/domain/types';
	import Avatar from '#lib/ui/Avatar.svelte';
	import CategoryDonut from '#lib/ui/CategoryDonut.svelte';
	import DayTrend from '#lib/ui/DayTrend.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Money from '#lib/ui/Money.svelte';
	import PaidConsumedBars from '#lib/ui/PaidConsumedBars.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const w = $derived(data.workspace);
	const currency = $derived(w.trip.baseCurrency);
	const me = $derived(w.membersWithTotals.find((member) => member.id === w.member.id));
	const names = $derived(new Map(w.members.map((member) => [member.id, member.displayName])));
	const recent = $derived(
		[...w.expenses]
			.sort(
				(a, b) =>
					b.expenseDate.localeCompare(a.expenseDate) || b.createdAt.localeCompare(a.createdAt)
			)
			.slice(0, 4)
	);
	const paid = $derived(w.membersWithTotals.filter((member) => member.leftAt === null).length);

	const paidConsumedRows = $derived(
		w.analysis.perMember.map((pm) => ({
			name: names.get(pm.memberId) ?? 'Someone',
			paid: pm.paid,
			consumed: pm.consumed,
			net: pm.net,
			isYou: pm.memberId === w.member.id
		}))
	);
</script>

<svelte:head>
	<title>{w.trip.name} · Overview · tripzplit</title>
</svelte:head>

<section class="wrap page overview">
	{#if w.trip.status === 'closed'}
		<div class="closed-banner">
			<Icon name="clock" size={17} />
			<span>
				This trip is closed. The settlement below is the snapshot saved
				{#if w.trip.closedAt}on {formatDate(w.trip.closedAt.slice(0, 10))}{/if}.
			</span>
			<a href={`/app/${w.trip.id}/balances`}>View settlement</a>
		</div>
	{/if}

	{#if w.warnings.length > 0}
		<div class="alert warn" role="status" style="margin-bottom: 16px">
			<Icon name="alert" size={17} />
			<span>{w.warnings[0].message}</span>
		</div>
	{/if}

	<div class="summary">
		<div class="summary-item">
			<span>Total spent</span>
			<Money amount={w.analysis.total} {currency} />
		</div>
		<div class="summary-item">
			<span>Your balance</span>
			{#if me && me.net > 0}
				<strong class="pos">owed <Money amount={me.net} {currency} /></strong>
			{:else if me && me.net < 0}
				<strong class="neg">you owe <Money amount={Math.abs(me.net)} {currency} /></strong>
			{:else}
				<strong>settled</strong>
			{/if}
		</div>
		<div class="summary-item">
			<span>To settle</span>
			<strong>
				{w.analysis.settlement.transfers.length}
				{w.analysis.settlement.transfers.length === 1 ? 'payment' : 'payments'}
			</strong>
		</div>
		<div class="summary-item">
			<span>Trip</span>
			<strong>{data.dayCount} days · {paid} active</strong>
		</div>
	</div>

	<div class="overview-grid">
		<section class="card settle-card">
			<div class="card-heading">
				<h2>Settlement</h2>
				<a href={`/app/${w.trip.id}/balances`}>Details</a>
			</div>
			{#if w.analysis.settlement.transfers.length === 0}
				<p class="empty-line">Everyone is even.</p>
			{:else}
				<ul class="settle-list">
					{#each w.analysis.settlement.transfers as transfer (transfer.from + transfer.to)}
						<li>
							<Avatar name={names.get(transfer.from) ?? '?'} size="sm" />
							<span class="settle-text">
								<strong>{names.get(transfer.from) ?? 'Someone'}</strong>
								<Icon name="arrow-right" size={13} />
								<strong>{names.get(transfer.to) ?? 'Someone'}</strong>
							</span>
							<Money amount={transfer.amount} {currency} />
						</li>
					{/each}
				</ul>
				<p class="settle-note">
					{w.analysis.rawDebtEdges} raw {w.analysis.rawDebtEdges === 1 ? 'debt' : 'debts'} simplified
					into {w.analysis.settlement.transfers.length}
					{w.analysis.settlement.transfers.length === 1 ? 'payment' : 'payments'}.
				</p>
			{/if}
			<details class="disclosure">
				<summary>How this is calculated</summary>
				<p class="small muted">
					Each person's share is subtracted from what they paid. Positive balances are matched with
					negative ones, largest first, until everything clears. Amounts are whole paise.
				</p>
			</details>
		</section>

		<section class="card expenses-card">
			<div class="card-heading">
				<h2>Recent expenses</h2>
				<a href={`/app/${w.trip.id}/expenses`}>All {w.expenses.length}</a>
			</div>
			{#if recent.length === 0}
				<div class="empty-line">
					<p>No expenses yet.</p>
					{#if w.trip.status === 'active'}
						<a class="btn sm" href={`/app/${w.trip.id}/expenses/new`}>Add the first one</a>
					{/if}
				</div>
			{:else}
				<ul class="expense-list">
					{#each recent as expense (expense.id)}
						<li>
							<span class="expense-icon" aria-hidden="true">
								{CATEGORY_EMOJI[expense.category]}
							</span>
							<span class="expense-main">
								<strong>{expense.title}</strong>
								<span>
									{names.get(expense.payerId) ?? 'Someone'} paid · {formatDate(expense.expenseDate)}
								</span>
							</span>
							<Money amount={expense.amount} {currency} />
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<div class="charts-grid" style="margin-top: 16px">
		<section class="card category-card">
			<div class="card-heading">
				<h2>Category Breakdown</h2>
			</div>
			<CategoryDonut categories={w.analysis.categories} {currency} />
		</section>

		<section class="card trend-card">
			<div class="card-heading">
				<h2>Daily Spend Trend</h2>
			</div>
			<DayTrend days={w.analysis.days} {currency} startDate={w.trip.startDate} />
		</section>
	</div>

	<section class="card paid-consumed-card" style="margin-top: 16px">
		<div class="card-heading">
			<h2>Paid vs Consumed Shares</h2>
		</div>
		<p class="card-sub">Comparison of actual amounts paid out versus each person's fair share.</p>
		<div class="bars-container">
			<PaidConsumedBars rows={paidConsumedRows} {currency} />
		</div>
	</section>

	<div class="quick-row">
		<a class="quick-link" href={`/app/${w.trip.id}/members`}>
			<Icon name="users" size={18} />
			<span><strong>{w.members.length} people</strong> in the group</span>
			<Icon name="chevron" size={15} />
		</a>
		<a class="quick-link" href={`/app/${w.trip.id}/settings`}>
			<Icon name="settings" size={18} />
			<span><strong>Trip Settings</strong> & Route</span>
			<Icon name="chevron" size={15} />
		</a>
	</div>
</section>

<style>
	.overview {
		max-width: 1040px;
	}

	.closed-banner {
		display: flex;
		align-items: center;
		gap: 9px;
		flex-wrap: wrap;
		padding: 11px 14px;
		border-radius: 13px;
		background: var(--warn-tint);
		color: var(--warn);
		font-size: 0.86rem;
		font-weight: 600;
		margin-bottom: 16px;
	}

	.closed-banner a {
		color: inherit;
		margin-left: auto;
	}

	.summary {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1px;
		background: var(--line);
		border: 1px solid var(--line);
		border-radius: 18px;
		overflow: hidden;
		margin-bottom: 16px;
	}

	.summary-item {
		display: grid;
		gap: 6px;
		padding: 16px 18px;
		background: var(--surf);
		min-width: 0;
	}

	.summary-item > span {
		font-size: 0.72rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--t3);
	}

	.summary-item :global(.money),
	.summary-item strong {
		font-family: var(--font-display);
		font-size: 1.12rem;
		font-weight: 700;
		color: var(--t1);
		line-height: 1.25;
	}

	.summary-item .pos {
		color: var(--good);
	}

	.summary-item .neg {
		color: var(--bad);
	}

	.overview-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 16px;
	}

	.card-heading {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 14px;
	}

	.card-heading h2 {
		font-size: 1.1rem;
	}

	.card-heading a {
		font-size: 0.8rem;
		font-weight: 600;
	}

	.charts-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 16px;
	}

	.card-sub {
		color: var(--t3);
		font-size: 0.86rem;
		margin-bottom: 12px;
	}

	.bars-container {
		margin-top: 10px;
	}

	.settle-list,
	.expense-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}

	.settle-list li {
		display: flex;
		align-items: center;
		gap: 9px;
	}

	.settle-text {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		flex: 1;
		min-width: 0;
		font-size: 0.88rem;
		color: var(--t2);
		flex-wrap: wrap;
	}

	.settle-text :global(svg) {
		color: var(--t3);
	}

	.settle-list :global(.money) {
		font-size: 0.88rem;
	}

	.settle-note {
		margin-top: 14px;
		font-size: 0.78rem;
		color: var(--t3);
	}

	.disclosure {
		margin-top: 14px;
		padding: 10px 12px;
	}

	.empty-line {
		display: grid;
		gap: 10px;
		justify-items: start;
		color: var(--t3);
		font-size: 0.9rem;
	}

	.expense-list li {
		display: flex;
		align-items: center;
		gap: 10px;
		padding-bottom: 10px;
		border-bottom: 1px dashed var(--line);
	}

	.expense-list li:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}

	.expense-icon {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 10px;
		background: var(--chip);
		font-size: 1rem;
		flex: 0 0 auto;
	}

	.expense-main {
		display: grid;
		gap: 2px;
		flex: 1;
		min-width: 0;
	}

	.expense-main strong {
		font-size: 0.88rem;
		color: var(--t1);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.expense-main span {
		font-size: 0.76rem;
		color: var(--t3);
	}

	.expense-list :global(.money) {
		font-size: 0.88rem;
		white-space: nowrap;
	}

	.quick-row {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		margin-top: 16px;
	}

	.quick-link {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 13px 15px;
		border: 1px solid var(--line);
		border-radius: 14px;
		background: var(--surf);
		color: var(--t3);
		font-size: 0.82rem;
		text-decoration: none;
	}

	.quick-link:hover {
		border-color: var(--acc);
		color: var(--t2);
	}

	.quick-link span {
		flex: 1;
	}

	.quick-link strong {
		color: var(--t1);
	}

	@media (max-width: 860px) {
		.summary {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.overview-grid,
		.charts-grid {
			grid-template-columns: 1fr;
		}
		.quick-row {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 480px) {
		.summary-item {
			padding: 13px 14px;
		}
	}
</style>
