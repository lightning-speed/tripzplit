<script lang="ts">
	import ExpenseForm from '#lib/ui/ExpenseForm.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const w = $derived(data.workspace);
</script>

<svelte:head>
	<title>Add expense · {w.trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page form-page">
	<header class="page-head">
		<div>
			<a class="back" href={`/app/${w.trip.id}/expenses`}>
				<Icon name="back" size={15} /> Expenses
			</a>
			<h1>Add expense</h1>
			<p>Record what someone paid and who shares it.</p>
		</div>
	</header>

	{#if form?.message}
		<div class="alert" role="alert" style="margin-bottom: 16px">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	<div class="card">
		<ExpenseForm
			trip={w.trip}
			members={w.members}
			currentMemberId={w.member.id}
			today={data.today}
			action=""
			seed={data.requestId}
			values={form?.values}
			fields={form?.fields}
			submitLabel="Add expense"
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
