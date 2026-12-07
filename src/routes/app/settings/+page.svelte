<script lang="ts">
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import ThemeToggle from '#lib/ui/ThemeToggle.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const fields = $derived(form?.fields ?? {});
	const values = $derived(form?.values ?? {});
	const text = (key: string, fallback = '') => {
		const value = values[key];
		return typeof value === 'string' ? value : fallback;
	};

	const presets = [
		{ name: 'Plum', h: 300, h2: 45 },
		{ name: 'Indigo', h: 248, h2: 14 },
		{ name: 'Forest', h: 158, h2: 38 },
		{ name: 'Ocean', h: 202, h2: 18 }
	];
	let hue = $state(300);
	let hue2 = $state(45);

	onMount(() => {
		const style = getComputedStyle(document.documentElement);
		const h = Number.parseInt(style.getPropertyValue('--h'), 10);
		const h2 = Number.parseInt(style.getPropertyValue('--h2'), 10);
		if (Number.isFinite(h)) hue = h;
		if (Number.isFinite(h2)) hue2 = h2;
	});

	function applyHues(h: number, h2: number) {
		hue = h;
		hue2 = h2;
		document.documentElement.style.setProperty('--h', String(h));
		document.documentElement.style.setProperty('--h2', String(h2));
		localStorage.setItem('tripzplit-hues', JSON.stringify({ h, h2 }));
	}
</script>

<svelte:head>
	<title>Settings · tripzplit</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap page settings-page">
	<header class="page-head">
		<div>
			<a class="back" href="/app"><Icon name="back" size={15} /> Your trips</a>
			<h1>Settings</h1>
			<p>Your profile and appearance across all trips.</p>
		</div>
	</header>

	{#if form?.message}
		<div class="alert" role="alert" style="margin-bottom: 16px">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	<div class="settings-stack">
		<form
			method="POST"
			class="card stack-sm"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update({ reset: false });
					busy = false;
				};
			}}
		>
			<h2>Profile</h2>
			<div class="field">
				<label for="displayName">Display name</label>
				<input
					class="input"
					class:error={fields.displayName}
					id="displayName"
					name="displayName"
					required
					maxlength="60"
					value={text('displayName', data.profile.displayName)}
				/>
				{#if fields.displayName}<p class="error-text">{fields.displayName}</p>{/if}
			</div>
			<div class="form-grid">
				<div class="field">
					<label for="defaultCurrency">Default currency</label>
					<select class="select" id="defaultCurrency" name="defaultCurrency">
						<option value="">No default</option>
						{#each data.currencies as currency (currency)}
							<option
								value={currency}
								selected={text('defaultCurrency', data.profile.defaultCurrency ?? '') === currency}
							>
								{currency}
							</option>
						{/each}
					</select>
				</div>
				<div class="field">
					<label for="upiId">UPI ID <span class="muted">(optional)</span></label>
					<input
						class="input"
						class:error={fields.upiId}
						id="upiId"
						name="upiId"
						maxlength="64"
						placeholder="name@bank"
						autocomplete="off"
						value={text('upiId', data.profile.upiId ?? '')}
					/>
					{#if fields.upiId}<p class="error-text">{fields.upiId}</p>{/if}
				</div>
			</div>
			<p class="hint">
				The UPI ID is used only to build payment links on settlement rows. This app never receives
				or moves money.
			</p>
			<div class="row" style="justify-content: flex-end">
				<button class="btn" type="submit" disabled={busy}>
					{busy ? 'Saving…' : 'Save profile'}
				</button>
			</div>
		</form>

		<section class="card stack-sm">
			<h2>Appearance</h2>
			<p class="muted small">
				Pick a colour pair and choose a theme. On phones the theme switch lives here instead of the
				menu.
			</p>
			<div class="theme-mode-row">
				<span class="label">Theme mode</span>
				<ThemeToggle />
			</div>
			<div class="preset-row">
				{#each presets as preset (preset.name)}
					<button
						type="button"
						class="preset"
						class:active={hue === preset.h && hue2 === preset.h2}
						onclick={() => applyHues(preset.h, preset.h2)}
					>
						<span
							class="swatch"
							style="background: linear-gradient(135deg, hsl({preset.h} 62% 48%), hsl({preset.h2} 70% 58%))"
						></span>
						{preset.name}
					</button>
				{/each}
			</div>
			<div class="hue-controls">
				<label>
					<span class="label">Primary hue</span>
					<input
						type="range"
						min="0"
						max="359"
						value={hue}
						oninput={(event) => applyHues(Number(event.currentTarget.value), hue2)}
					/>
				</label>
				<label>
					<span class="label">Accent hue</span>
					<input
						type="range"
						min="0"
						max="359"
						value={hue2}
						oninput={(event) => applyHues(hue, Number(event.currentTarget.value))}
					/>
				</label>
			</div>
		</section>

		<section class="card about-card">
			<h2>Account</h2>
			<p class="small muted">
				Signed in as {data.user.email || 'a guest'}. {#if data.user.isGuest}Guest trips stay on this
					browser for seven days; create an account to keep them.{/if}
			</p>
			<div class="row" style="margin-top: 12px">
				<a class="btn ghost sm" href="/api/health">Service health</a>
				<form method="POST" action="/logout">
					<button class="btn ghost sm" type="submit">Sign out</button>
				</form>
			</div>
		</section>
	</div>
</section>

<style>
	.settings-page {
		max-width: 760px;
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

	.settings-stack {
		display: grid;
		gap: 16px;
	}

	.preset-row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}

	.theme-mode-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding-bottom: 14px;
		border-bottom: 1px solid var(--line);
		margin-bottom: 2px;
	}

	.preset {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 7px 12px 7px 7px;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: var(--surf);
		color: var(--t2);
		font-size: 0.82rem;
		font-weight: 600;
		cursor: pointer;
	}

	.preset.active {
		border-color: var(--acc);
		color: var(--acc-t);
	}

	.swatch {
		width: 22px;
		height: 22px;
		border-radius: 50%;
	}

	.hue-controls {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
		margin-top: 6px;
	}

	.hue-controls label {
		display: grid;
		gap: 6px;
	}

	.hue-controls input {
		width: 100%;
		accent-color: var(--acc);
	}

	.about-card p {
		max-width: 60ch;
	}

	@media (max-width: 560px) {
		.hue-controls {
			grid-template-columns: 1fr;
		}
	}
</style>
