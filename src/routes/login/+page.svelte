<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthLayout from '#lib/ui/AuthLayout.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const values = $derived(form?.values ?? {});
	const fields = $derived(form?.fields ?? {});
	const signupHref = $derived(`/signup?next=${encodeURIComponent(data.next)}`);
</script>

<svelte:head>
	<title>Sign in · tripzplit</title>
	<meta name="description" content="Sign in to your tripzplit trips and balances." />
	<meta name="robots" content="noindex" />
</svelte:head>

<AuthLayout
	title="Ready to take on this journey?"
	subtitle="Sign in to pick up your trips, routes and balances where you left them."
>
	<h2>Sign in</h2>

	{#if data.demoHint}
		<div class="alert info" role="status">
			<Icon name="info" size={17} />
			<span>
				Guest access is unavailable here. Create an account, then open the sample trip from your
				dashboard.
			</span>
		</div>
	{/if}

	{#if form?.message}
		<div class="alert" role="alert">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	<form
		method="POST"
		action="?/login"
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
				autocomplete="current-password"
				required
				aria-describedby={fields.password ? 'password-error' : undefined}
			/>
			{#if fields.password}<p class="error-text" id="password-error">{fields.password}</p>{/if}
		</div>
		<button class="btn" type="submit" disabled={busy}>
			{busy ? 'Signing in…' : 'Sign in'}
		</button>
	</form>

	<div class="or"><span>or</span></div>

	<form method="POST" action="?/guest">
		<button class="btn ghost full" type="submit">Continue as a guest</button>
	</form>
	<p class="small muted">Guest trips last seven days on this browser.</p>

	<p class="small muted">
		New here? <a href={signupHref}>Create an account</a>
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
