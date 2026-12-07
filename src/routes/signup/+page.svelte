<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthLayout from '#lib/ui/AuthLayout.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const values = $derived(form?.values ?? {});
	const fields = $derived(form?.fields ?? {});
	const loginHref = $derived(`/login?next=${encodeURIComponent(data.next)}`);
</script>

<svelte:head>
	<title>Create your account · tripzplit</title>
	<meta
		name="description"
		content="Create a tripzplit account to plan trips and track shared expenses."
	/>
	<meta name="robots" content="noindex" />
</svelte:head>

<AuthLayout
	title="Every trip starts with a first stop."
	subtitle="Create an account to keep your plans and balances across devices."
>
	<h2>Create account</h2>

	{#if form?.message}
		<div class="alert" role="alert">
			<span>{form.message}</span>
		</div>
	{/if}

	<form
		method="POST"
		action="?/signup"
		class="stack-sm"
		use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update({ reset: false });
				busy = false;
			};
		}}
	>
		<input type="hidden" name="next" value={data.next} />
		<div class="field">
			<label for="name">Your name</label>
			<input
				class="input"
				class:error={fields.name}
				id="name"
				name="name"
				autocomplete="name"
				required
				maxlength="60"
				value={values.name ?? ''}
				aria-describedby={fields.name ? 'name-error' : undefined}
			/>
			{#if fields.name}<p class="error-text" id="name-error">{fields.name}</p>{/if}
		</div>
		<div class="field">
			<label for="email">Email</label>
			<input
				class="input"
				class:error={fields.email}
				id="email"
				name="email"
				type="email"
				autocomplete="email"
				required
				value={values.email ?? ''}
				aria-describedby={fields.email ? 'email-error' : undefined}
			/>
			{#if fields.email}<p class="error-text" id="email-error">{fields.email}</p>{/if}
		</div>
		<div class="field">
			<label for="password">Password</label>
			<input
				class="input"
				class:error={fields.password}
				id="password"
				name="password"
				type="password"
				autocomplete="new-password"
				required
				minlength="8"
				aria-describedby="password-hint {fields.password ? 'password-error' : ''}"
			/>
			<p class="hint" id="password-hint">At least 8 characters.</p>
			{#if fields.password}<p class="error-text" id="password-error">{fields.password}</p>{/if}
		</div>
		<button class="btn" type="submit" disabled={busy}>
			{busy ? 'Creating account…' : 'Create account'}
		</button>
	</form>

	<div class="or"><span>or</span></div>

	<form method="POST" action="?/guest">
		<button class="btn ghost full" type="submit">Continue as guest</button>
	</form>
	<p class="small muted">Guest trips last seven days on this browser.</p>

	<p class="small muted">
		Already have an account? <a href={loginHref}>Sign in</a>
	</p>
</AuthLayout>

<style>
	.full {
		width: 100%;
	}

	.or {
		display: flex;
		align-items: center;
		gap: 10px;
		color: var(--t3);
		font-size: 0.72rem;
	}

	.or::before,
	.or::after {
		content: '';
		height: 1px;
		flex: 1;
		background: var(--line);
	}
</style>
