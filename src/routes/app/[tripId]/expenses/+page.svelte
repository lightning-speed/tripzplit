<script lang="ts">
	import { formatDate } from '#lib/domain/dates';
	import { CATEGORY_LABELS, type Expense } from '#lib/domain/types';
	import Icon from '#lib/ui/Icon.svelte';
	import Money from '#lib/ui/Money.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const w = $derived(data.workspace);
	const currency = $derived(w.trip.baseCurrency);
	const names = $derived(new Map(w.members.map((member) => [member.id, member.displayName])));
	const closed = $derived(w.trip.status === 'closed');
	const groups = $derived.by(() => {
		const sorted = [...w.expenses].sort(
			(a, b) => b.expenseDate.localeCompare(a.expenseDate) || b.createdAt.localeCompare(a.createdAt)
		);
		const map: Record<string, Expense[]> = {};
		for (const expense of sorted) {
			(map[expense.expenseDate] ??= []).push(expense);
		}
		return Object.entries(map);
	});
	const canEdit = (expense: Expense) =>
		!closed && (w.isAdmin || expense.createdBy === w.member.userId);
	const adminManaging = (expense: Expense) => w.isAdmin && expense.createdBy !== w.member.userId;
</script>

<svelte:head>
	<title>Expenses · {w.trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page expenses-page">
	<header class="page-head">
		<div>
			<h1>Expenses</h1>
			<p>
				{w.expenses.length} recorded · <Money amount={w.analysis.total} {currency} />
				{#if w.isAdmin && !closed}
					<br /><span class="muted small">As admin, you can edit or delete any expense.</span>
				{/if}
			</p>
		</div>
		{#if !closed}
			<a class="btn" href={`/app/${w.trip.id}/expenses/new`}>
				<Icon name="plus" size={17} /> Add expense
			</a>
		{/if}
	</header>

	{#if form?.message}
		<div class="alert" role="alert" style="margin-bottom: 16px">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	{#if groups.length === 0}
		<div class="card">
			<div class="empty">
				<span class="empty-icon"><Icon name="receipt" size={26} /></span>
				<h2>No expenses yet</h2>
				<p>Add what someone paid, then choose who shares it.</p>
				{#if !closed}<a class="btn" href={`/app/${w.trip.id}/expenses/new`}>
						Add the first expense
					</a>{/if}
			</div>
		</div>
	{:else}
		<div class="expense-groups">
			{#each groups as [date, list] (date)}
				<section class="day-group">
					<h2 class="day-heading">
						{formatDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}
					</h2>
					<ul class="expense-list">
						{#each list as expense (expense.id)}
							<li class="expense-row">
								<span class="expense-icon" aria-hidden="true">
									{#if expense.category === 'stay'}🛏️
									{:else if expense.category === 'food'}🍛
									{:else if expense.category === 'transport'}🚕
									{:else if expense.category === 'activities'}🎟️
									{:else if expense.category === 'shopping'}🛍️
									{:else}✨{/if}
								</span>
								<div class="expense-main">
									<div class="expense-title">
										<strong>{expense.title}</strong>
										{#if expense.shares.some((share) => share.adminOverride)}
											<span class="override-note">admin override</span>
										{/if}
									</div>
									<p class="expense-meta">
										{names.get(expense.payerId) ?? 'Someone'} paid · {CATEGORY_LABELS[
											expense.category
										]} ·
										{expense.splitType === 'equal' ? 'equal split' : 'exact split'} with
										{expense.shares.length}
										{expense.shares.length === 1 ? 'person' : 'people'}
									</p>
								</div>
								<div class="expense-side">
									<Money amount={expense.amount} {currency} />
									{#if canEdit(expense)}
										<details class="row-menu">
											<summary aria-label={`Actions for ${expense.title}`}>
												Manage{#if adminManaging(expense)}
													<span>· admin</span>{/if}
											</summary>
											<div class="menu-body">
												<a href={`/app/${w.trip.id}/expenses/${expense.id}`}>Edit</a>
												<form method="POST" action="?/remove">
													<input type="hidden" name="id" value={expense.id} />
													<input type="hidden" name="version" value={expense.version} />
													<button
														class="link-btn danger-link"
														type="submit"
														onclick={(event) => {
															if (!confirm(`Delete “${expense.title}”?`)) event.preventDefault();
														}}
													>
														Delete
													</button>
												</form>
											</div>
										</details>
									{/if}
								</div>
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>

		<details class="disclosure" style="margin-top: 18px">
			<summary>How splits work</summary>
			<p class="small muted">
				The payer's share is included with everyone else's. Equal splits divide the amount in whole
				minor units; any remainder is assigned deterministically. Exact splits must add up to the
				total. A person who was not on the trip on that date is excluded unless an admin adds them.
			</p>
		</details>
	{/if}
</section>

<style>
	.expenses-page {
		max-width: 900px;
	}

	.expense-groups {
		display: grid;
		gap: 22px;
	}

	.day-heading {
		font-size: 0.78rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--t3);
		margin-bottom: 8px;
	}

	.expense-list {
		list-style: none;
		margin: 0;
		padding: 0;
		border: 1px solid var(--line);
		border-radius: 16px;
		background: var(--surf);
		overflow: hidden;
	}

	.expense-row {
		display: flex;
		align-items: flex-start;
		gap: 11px;
		padding: 14px 16px;
		border-bottom: 1px solid var(--line);
	}

	.expense-row:last-child {
		border-bottom: 0;
	}

	.expense-icon {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		border-radius: 11px;
		background: var(--chip);
		font-size: 1.05rem;
		flex: 0 0 auto;
	}

	.expense-main {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 3px;
	}

	.expense-title {
		display: flex;
		align-items: baseline;
		gap: 8px;
		flex-wrap: wrap;
	}

	.expense-title strong {
		color: var(--t1);
		font-size: 0.94rem;
	}

	.override-note {
		font-size: 0.68rem;
		font-weight: 700;
		color: var(--warn);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.expense-meta {
		color: var(--t3);
		font-size: 0.78rem;
	}

	.expense-side {
		display: grid;
		gap: 5px;
		justify-items: end;
		flex: 0 0 auto;
	}

	.expense-side :global(.money) {
		font-size: 0.96rem;
	}

	.row-menu {
		font-size: 0.76rem;
	}

	.row-menu > summary {
		cursor: pointer;
		color: var(--t3);
		list-style: none;
		text-align: right;
	}

	.row-menu > summary::-webkit-details-marker {
		display: none;
	}

	.row-menu[open] > summary {
		color: var(--acc-t);
	}

	.menu-body {
		display: flex;
		gap: 10px;
		align-items: center;
		margin-top: 4px;
	}

	.menu-body form {
		margin: 0;
	}

	.danger-link {
		color: var(--bad);
		font-size: 0.76rem;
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

	@media (max-width: 560px) {
		.expense-row {
			padding: 12px;
		}
		.expense-side :global(.money) {
			font-size: 0.86rem;
		}
	}
</style>
