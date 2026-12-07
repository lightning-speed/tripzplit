<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatDateRange } from '#lib/domain/dates';
	import Cover from '#lib/ui/Cover.svelte';
	import EmptyState from '#lib/ui/EmptyState.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const fields = $derived(form?.fields ?? {});
	const values = $derived(form?.values ?? {});
	const preview = $derived(data.preview);
	const closed = $derived(preview?.trip.status === 'closed');
	const loginHref = $derived(`/login?next=${encodeURIComponent(`/join/${data.code}`)}`);
</script>

<svelte:head>
	<title>{preview ? `Join ${preview.trip.name}` : 'Invite not found'} · tripzplit</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap page join-page">
	{#if !preview}
		<div class="card join-card">
			<EmptyState
				icon="link"
				title="That invite code does not match a trip"
				text="Codes are eight letters and numbers. They rotate when a trip closes, so an old screenshot may no longer work."
			>
				<a class="btn" href="/join"><Icon name="arrow-right" size={16} /> Try another code</a>
				<a class="btn ghost" href="/">Home</a>
			</EmptyState>
		</div>
	{:else}
		<div class="join-head">
			<span class="pill {closed ? 'warn' : 'good'}">
				<Icon name={closed ? 'clock' : 'users'} size={14} />
				{closed ? 'Trip closed' : 'Open for joining'}
			</span>
			<h1>You're invited to<br /><span class="grad">{preview.trip.name}</span></h1>
			<p class="muted">
				{preview.trip.origin} → {preview.trip.destination} · {formatDateRange(
					preview.trip.startDate,
					preview.trip.endDate
				)} · {preview.memberCount} traveller{preview.memberCount === 1 ? '' : 's'}
			</p>
		</div>

		<div class="card join-card">
			<Cover cover={preview.trip.cover} height={132} />
			{#if closed}
				<div class="alert warn" role="status" style="margin-top: 16px">
					<Icon name="info" size={17} />
					<span>
						This trip is read-only because it has been closed. Ask an admin to reopen it if you
						still need to join.
					</span>
				</div>
			{:else}
				{#if form?.message}
					<div class="alert" role="alert" style="margin-top: 16px">
						<Icon name="alert" size={17} /><span>{form.message}</span>
					</div>
				{/if}

				{#if data.signedIn}
					<form
						method="POST"
						action="?/join"
						class="stack-sm join-form"
						use:enhance={() => {
							busy = true;
							return async ({ update }) => {
								await update({ reset: false });
								busy = false;
							};
						}}
					>
						<div class="field">
							<label for="displayName">How should the group see you?</label>
							<input
								class="input"
								class:error={fields.displayName}
								id="displayName"
								name="displayName"
								value={values.displayName ?? data.userName}
								maxlength="60"
								required
							/>
							{#if fields.displayName}<p class="error-text">{fields.displayName}</p>{/if}
						</div>
						<button class="btn" type="submit" disabled={busy}>
							<Icon name="users" size={17} />
							{busy ? 'Joining…' : 'Join this trip'}
						</button>
						<p class="small muted">
							You're signed in. Your join date is recorded from today, so earlier expenses won't
							include you unless an admin adds you explicitly.
						</p>
					</form>
				{:else}
					<div class="guest-note">
						<Icon name="info" size={16} />
						<p class="small">
							Join as a guest to see the trip immediately. Guest sessions last seven days on this
							browser. Prefer an account? <a href={loginHref}>Sign in first</a>.
						</p>
					</div>
					<form
						method="POST"
						action="?/guest"
						class="stack-sm join-form"
						use:enhance={() => {
							busy = true;
							return async ({ update }) => {
								await update({ reset: false });
								busy = false;
							};
						}}
					>
						<div class="field">
							<label for="displayName">Your name in this trip</label>
							<input
								class="input"
								class:error={fields.displayName}
								id="displayName"
								name="displayName"
								placeholder="Guest traveller"
								maxlength="60"
								value={values.displayName ?? ''}
							/>
							{#if fields.displayName}<p class="error-text">{fields.displayName}</p>{/if}
						</div>
						<button class="btn" type="submit" disabled={busy}>
							<Icon name="sparkles" size={17} />
							{busy ? 'Joining…' : 'Join as guest'}
						</button>
					</form>
				{/if}
			{/if}
			<p class="small muted" style="margin-top: 14px">
				Invite code <span class="mono code">{data.code}</span> · Anyone with this link can join while
				the trip is active.
			</p>
		</div>
	{/if}
</section>

<style>
	.join-page {
		display: grid;
		justify-items: center;
		gap: 22px;
		padding-block: 42px 80px;
	}

	.join-head {
		display: grid;
		justify-items: center;
		gap: 10px;
		text-align: center;
		max-width: 66ch;
	}

	.join-head h1 {
		font-size: clamp(2rem, 1.6rem + 1.8vw, 3.3rem);
	}

	.grad {
		background: linear-gradient(100deg, var(--acc), var(--acc2));
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}

	.join-card {
		width: min(520px, 100%);
	}

	.join-form {
		margin-top: 16px;
	}

	.guest-note {
		display: flex;
		gap: 9px;
		align-items: flex-start;
		margin-top: 16px;
		padding: 11px 13px;
		border-radius: 12px;
		background: var(--tint);
		color: var(--acc-t);
	}

	.guest-note :global(svg) {
		flex: 0 0 auto;
		margin-top: 2px;
	}

	.guest-note a {
		color: inherit;
		font-weight: 700;
	}

	.code {
		font-weight: 700;
		letter-spacing: 0.08em;
		color: var(--t1);
	}
</style>
