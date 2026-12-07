<script lang="ts">
	import ExpenseForm from '#lib/ui/ExpenseForm.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const w = $derived(data.workspace);
	const today = $derived(data.expense.expenseDate);
</script>

<svelte:head>
	<title>Edit expense · {w.trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page form-page">
	<header class="page-head">
		<div>
			<a class="back" href={`/app/${w.trip.id}/expenses`}>
				<Icon name="back" size={15} /> Expenses
			</a>
			<h1>Edit expense</h1>
		</div>
		{#if w.trip.status === 'active' && (w.isAdmin || data.expense.createdBy === w.member.userId)}
			<form method="POST" action="?/remove">
				<input type="hidden" name="id" value={data.expense.id} />
				<input type="hidden" name="version" value={data.expense.version} />
				<button
					type="submit"
					class="btn danger sm"
					onclick={(event) => {
						if (!confirm(`Are you sure you want to delete “${data.expense.title}”?`))
							event.preventDefault();
					}}
				>
					<Icon name="trash" size={15} /> Delete Expense
				</button>
			</form>
		{/if}
	</header>

	{#if form?.message}
		<div class="alert" role="alert" style="margin-bottom: 16px">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	{#if w.trip.status === 'closed'}
		<div class="alert warn" role="status" style="margin-bottom: 16px">
			<Icon name="clock" size={17} />
			<span>This trip is closed. Reopen it in settings before editing expenses.</span>
		</div>
	{/if}

	<div class="card">
		<ExpenseForm
			trip={w.trip}
			members={w.members}
			currentMemberId={w.member.id}
			expense={data.expense}
			{today}
			action="?/update"
			seed={data.expense.clientRequestId}
			values={form?.values}
			fields={form?.fields}
			submitLabel="Save changes"
			cancelHref={`/app/${w.trip.id}/expenses`}
		/>
	</div>
</section>

<style>
	.form-page {
		max-width: 820px;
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
</style>
