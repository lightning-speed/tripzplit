<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/ui/Icon.svelte';
	import Cover from '#lib/ui/Cover.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const fields = $derived(form?.fields ?? {});
	const values = $derived(form?.values ?? {});
	const text = (key: string, fallback = '') => {
		const value = values[key];
		return typeof value === 'string' ? value : fallback;
	};
	let selectedCover = $state(text('cover', 'compass'));
</script>

<svelte:head>
	<title>New trip · tripzplit</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap page new-page">
	<header class="page-head">
		<div>
			<a class="back" href="/app"><Icon name="back" size={15} /> Your trips</a>
			<h1>New trip</h1>
			<p>You will be the admin. Share the invite code after creating it.</p>
		</div>
	</header>

	{#if form?.message}
		<div class="alert" role="alert" style="margin-bottom: 16px">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	<form
		method="POST"
		class="card stack"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		<input type="hidden" name="clientRequestId" value={text('clientRequestId', data.requestId)} />

		<div class="form-grid">
			<div class="field full">
				<label for="name">Trip name</label>
				<input
					class="input"
					class:error={fields.name}
					id="name"
					name="name"
					required
					maxlength="80"
					placeholder="Rajasthan Trip"
					value={text('name')}
				/>
				{#if fields.name}<p class="error-text">{fields.name}</p>{/if}
			</div>
			<div class="field">
				<label for="origin">From</label>
				<input
					class="input"
					class:error={fields.origin}
					id="origin"
					name="origin"
					required
					maxlength="80"
					placeholder="Delhi"
					value={text('origin')}
				/>
				{#if fields.origin}<p class="error-text">{fields.origin}</p>{/if}
			</div>
			<div class="field">
				<label for="destination">To</label>
				<input
					class="input"
					class:error={fields.destination}
					id="destination"
					name="destination"
					required
					maxlength="80"
					placeholder="Udaipur"
					value={text('destination')}
				/>
				{#if fields.destination}<p class="error-text">{fields.destination}</p>{/if}
			</div>
			<div class="field">
				<label for="startDate">Start date</label>
				<input
					class="input"
					class:error={fields.startDate}
					id="startDate"
					name="startDate"
					type="date"
					required
					value={text('startDate', data.defaults.startDate)}
				/>
				{#if fields.startDate}<p class="error-text">{fields.startDate}</p>{/if}
			</div>
			<div class="field">
				<label for="endDate">End date</label>
				<input
					class="input"
					class:error={fields.endDate}
					id="endDate"
					name="endDate"
					type="date"
					required
					value={text('endDate', data.defaults.endDate)}
				/>
				{#if fields.endDate}<p class="error-text">{fields.endDate}</p>{/if}
			</div>
			<div class="field">
				<label for="baseCurrency">Currency</label>
				<select class="select" id="baseCurrency" name="baseCurrency">
					{#each data.currencies as currency (currency)}
						<option
							value={currency}
							selected={text('baseCurrency', data.defaults.baseCurrency) === currency}
						>
							{currency}
						</option>
					{/each}
				</select>
				<p class="hint">One currency for the whole trip.</p>
			</div>
			<div class="field">
				<label for="timezone">Timezone</label>
				<select class="select" id="timezone" name="timezone">
					{#each data.timezones as zone (zone)}
						<option value={zone} selected={text('timezone', data.defaults.timezone) === zone}>
							{data.timezoneLabels[zone] ?? zone}
						</option>
					{/each}
				</select>
				<p class="hint">Used for join and leave dates.</p>
			</div>
			<div class="field full">
				<label for="description">Note <span class="muted">(optional)</span></label>
				<textarea
					class="textarea"
					id="description"
					name="description"
					maxlength="280"
					placeholder="Six days, four friends, one very full car.">{text('description')}</textarea
				>
			</div>
		</div>

		<fieldset class="cover-field">
			<legend class="label">Cover</legend>
			<div class="cover-options">
				{#each data.covers as cover (cover)}
					<label class="cover-option" class:selected={selectedCover === cover}>
						<input
							type="radio"
							name="cover"
							value={cover}
							checked={selectedCover === cover}
							onchange={() => (selectedCover = cover)}
						/>
						<Cover {cover} height={54} />
						<span>{data.coverLabels[cover]}</span>
					</label>
				{/each}
			</div>
		</fieldset>

		<div class="row" style="justify-content: flex-end">
			<a class="btn ghost" href="/app">Cancel</a>
			<button class="btn" type="submit" disabled={busy}>
				<Icon name="arrow-right" size={17} />
				{busy ? 'Creating…' : 'Create trip'}
			</button>
		</div>
	</form>
</section>

<style>
	.new-page {
		max-width: 840px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--t3);
		font-size: 0.84rem;
		font-weight: 600;
		text-decoration: none;
		margin-bottom: 8px;
	}

	.back:hover {
		color: var(--acc-t);
	}

	.cover-field {
		border: 0;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 8px;
	}

	.cover-options {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 8px;
	}

	.cover-option {
		display: grid;
		gap: 6px;
		padding: 6px;
		border: 1px solid var(--line);
		border-radius: 14px;
		cursor: pointer;
		font-size: 0.74rem;
		font-weight: 600;
		color: var(--t3);
		text-align: center;
	}

	.cover-option input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.cover-option.selected {
		border-color: var(--acc);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--acc) 18%, transparent);
		color: var(--acc-t);
	}

	@media (max-width: 640px) {
		.cover-options {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
