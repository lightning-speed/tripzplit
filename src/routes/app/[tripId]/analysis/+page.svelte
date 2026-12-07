<script lang="ts">
	import Avatar from '#lib/ui/Avatar.svelte';
	import CategoryDonut from '#lib/ui/CategoryDonut.svelte';
	import DayTrend from '#lib/ui/DayTrend.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Money from '#lib/ui/Money.svelte';
	import PaidConsumedBars from '#lib/ui/PaidConsumedBars.svelte';
	import Qr from '#lib/ui/Qr.svelte';
	import { settlementText, whatsappUrl } from '#lib/ui/upi';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const bundle = $derived(data.bundle);
	const trip = $derived(bundle.trip);
	const currency = $derived(trip.baseCurrency);
	const analysis = $derived(bundle.analysis);
	const names = $derived(new Map(bundle.members.map((m) => [m.id, m.displayName])));
	const name = (id: string) => names.get(id) ?? 'Someone';
	const transfers = $derived(analysis.settlement.transfers);
	const wa = $derived(
		whatsappUrl(
			settlementText({
				trip,
				members: bundle.members,
				transfers,
				total: analysis.total,
				rawDebtEdges: analysis.rawDebtEdges
			})
		)
	);

	const paidConsumedRows = $derived(
		analysis.perMember.map((pm) => ({
			name: name(pm.memberId),
			paid: pm.paid,
			consumed: pm.consumed,
			net: pm.net,
			isYou: pm.memberId === bundle.member.id
		}))
	);
	const activeCount = $derived(bundle.members.filter((m) => m.leftAt === null).length);
</script>

<svelte:head>
	<title>Analysis · {trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page analysis-page">
	<header class="page-head">
		<div>
			<h1>Trip Cost Analysis</h1>
			<p>
				Comprehensive end-of-trip report: category breakdown, daily trends, paid vs consumed shares,
				and debt simplification.
			</p>
		</div>
		<div class="row no-print">
			<a class="btn ghost sm" href={wa} target="_blank" rel="noopener">
				<Icon name="share" size={15} /> Share summary
			</a>
			<button class="btn ghost sm" type="button" onclick={() => window.print()}>
				<Icon name="download" size={15} /> Print / Export PDF
			</button>
		</div>
	</header>

	<div class="summary-grid">
		<div class="stat-card">
			<span>Total Spent</span>
			<Money amount={analysis.total} {currency} />
		</div>
		<div class="stat-card">
			<span>Average per person</span>
			<Money amount={activeCount > 0 ? Math.round(analysis.total / activeCount) : 0} {currency} />
		</div>
		<div class="stat-card">
			<span>Expenses Logged</span>
			<strong>{bundle.expenses.length}</strong>
		</div>
		<div class="stat-card">
			<span>Debts Simplified</span>
			<strong>{analysis.rawDebtEdges} → {transfers.length}</strong>
		</div>
	</div>

	<div class="charts-grid">
		<section class="card category-card">
			<h2>Category Breakdown</h2>
			<CategoryDonut categories={analysis.categories} {currency} />
		</section>

		<section class="card trend-card">
			<h2>Daily Spend Trend</h2>
			<DayTrend days={analysis.days} {currency} startDate={trip.startDate} />
		</section>
	</div>

	<section class="card paid-consumed-card">
		<h2>Paid vs Consumed Shares</h2>
		<p class="card-sub">Comparison of actual amounts paid out versus each person's fair share.</p>
		<div class="bars-container">
			<PaidConsumedBars rows={paidConsumedRows} {currency} />
		</div>
	</section>

	<section class="card settlement-card">
		<div class="card-heading">
			<h2>Settlement Plan</h2>
			<span class="pill acc">{transfers.length} payments</span>
		</div>

		{#if transfers.length === 0}
			<p class="empty-line">Everyone is even!</p>
		{:else}
			<ul class="transfer-list">
				{#each transfers as transfer, index (transfer.from + transfer.to)}
					{@const key = `${transfer.from}:${transfer.to}`}
					{@const link = data.upiLinks[key]}
					{@const qr = data.qrCodes[key]}
					<li class="transfer">
						<div class="transfer-people">
							<span class="transfer-index">{index + 1}</span>
							<Avatar name={name(transfer.from)} size="sm" />
							<span class="transfer-names">
								<strong>{name(transfer.from)}</strong>
								<Icon name="arrow-right" size={13} />
								<strong>{name(transfer.to)}</strong>
							</span>
						</div>
						<div class="transfer-amount">
							<Money amount={transfer.amount} {currency} />
							{#if link}
								<div class="transfer-actions no-print">
									<a class="btn sm" href={link}>Pay by UPI</a>
									{#if qr}
										<details class="qr-details">
											<summary>QR</summary>
											<div class="qr-pop">
												<Qr svg={qr} label={`UPI QR code for paying ${name(transfer.to)}`} />
											</div>
										</details>
									{/if}
								</div>
							{/if}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
		<p class="settle-note">
			Debt simplification reduced {analysis.rawDebtEdges} pairwise debts to {transfers.length} payments
			using greedy matching.
		</p>
	</section>
</section>

<style>
	.analysis-page {
		max-width: 960px;
		display: grid;
		gap: 16px;
	}

	.summary-grid {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 1px;
		background: var(--line);
		border: 1px solid var(--line);
		border-radius: 18px;
		overflow: hidden;
	}

	.stat-card {
		display: grid;
		gap: 6px;
		padding: 16px 18px;
		background: var(--surf);
	}

	.stat-card span {
		font-size: 0.72rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--t3);
	}

	.stat-card :global(.money),
	.stat-card strong {
		font-family: var(--font-display);
		font-size: 1.15rem;
		font-weight: 700;
		color: var(--t1);
	}

	.charts-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 16px;
	}

	.category-card h2,
	.trend-card h2,
	.paid-consumed-card h2 {
		font-size: 1.1rem;
		margin-bottom: 14px;
	}

	.card-sub {
		color: var(--t3);
		font-size: 0.86rem;
		margin-bottom: 14px;
	}

	.bars-container {
		margin-top: 10px;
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

	.transfer-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 12px;
	}

	.transfer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		padding-bottom: 12px;
		border-bottom: 1px dashed var(--line);
	}

	.transfer:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}

	.transfer-people {
		display: flex;
		align-items: center;
		gap: 9px;
		min-width: 0;
	}

	.transfer-index {
		display: grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--chip);
		color: var(--t3);
		font-size: 0.7rem;
		font-weight: 700;
		flex: 0 0 auto;
	}

	.transfer-names {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		flex-wrap: wrap;
		font-size: 0.9rem;
		color: var(--t2);
	}

	.transfer-amount {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}

	.transfer-actions {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.qr-details summary {
		cursor: pointer;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--acc-t);
		padding: 6px;
	}

	.qr-pop {
		position: absolute;
		z-index: 20;
		margin-top: 6px;
		padding: 6px;
		border-radius: 16px;
		background: var(--surf);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
	}

	.settle-note {
		margin-top: 14px;
		font-size: 0.8rem;
		color: var(--t3);
	}

	.empty-line {
		color: var(--t3);
		font-size: 0.9rem;
	}

	@media (max-width: 860px) {
		.summary-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.charts-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
