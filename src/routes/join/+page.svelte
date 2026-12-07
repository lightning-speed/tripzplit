<script lang="ts">
	import { enhance } from '$app/forms';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const fields = $derived(form?.fields ?? {});
	const values = $derived(form?.values ?? {});
</script>

<svelte:head>
	<title>Join a trip · tripzplit</title>
	<meta
		name="description"
		content="Enter an 8-character tripzplit invite code to join a group trip."
	/>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap page join-page">
	<div class="join-intro">
		<span class="pill acc2"><Icon name="link" size={14} /> Invite code</span>
		<h1>Someone saved you a seat.</h1>
		<p class="muted">
			Paste the eight-character code from the group chat. Letters and numbers only; we skip the
			confusing ones (no O, 0, I or L).
		</p>
	</div>

	<div class="card join-card">
		<h2>Join with a code</h2>
		<p class="card-sub">The code is not case-sensitive.</p>
		{#if form?.message}
			<div class="alert" role="alert" style="margin-top: 14px">
				<Icon name="alert" size={17} /><span>{form.message}</span>
			</div>
		{/if}
		<form
			method="POST"
			class="stack-sm"
			style="margin-top: 16px"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			<div class="field">
				<label for="code">Invite code</label>
				<input
					class="input mono code-input"
					class:error={fields.code}
					id="code"
					name="code"
					required
					minlength="8"
					maxlength="8"
					autocomplete="one-time-code"
					autocapitalize="characters"
					spellcheck="false"
					placeholder="RAJXKMPW"
					value={values.code ?? data.prefill}
					aria-describedby="code-hint {fields.code ? 'code-error' : ''}"
				/>
				<p class="hint" id="code-hint">Looks like <span class="mono">ABCD2345</span>.</p>
				{#if fields.code}<p class="error-text" id="code-error">{fields.code}</p>{/if}
			</div>
			<button class="btn" type="submit" disabled={busy}>
				<Icon name="arrow-right" size={17} />
				{busy ? 'Looking…' : 'Find the trip'}
			</button>
		</form>
		<p class="small muted" style="margin-top: 14px">
			No code? Ask the trip admin to open the trip and copy the invite link from Members. If you are
			signed in, <a href="/app">your trips are here</a>.
		</p>
	</div>
</section>

<style>
	.join-page {
		display: grid;
		justify-items: center;
		gap: 22px;
		padding-block: 54px 80px;
	}

	.join-intro {
		display: grid;
		gap: 10px;
		justify-items: center;
		text-align: center;
		max-width: 60ch;
	}

	.join-intro h1 {
		font-size: clamp(2rem, 1.6rem + 1.8vw, 3.2rem);
	}

	.join-card {
		width: min(460px, 100%);
	}

	.code-input {
		font-family: var(--font-display);
		font-size: 1.5rem;
		letter-spacing: 0.18em;
		text-align: center;
		text-transform: uppercase;
		padding-block: 14px;
	}
</style>
