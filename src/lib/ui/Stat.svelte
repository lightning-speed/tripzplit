<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let {
		label,
		value,
		hint,
		icon,
		tone = 'default',
		children
	}: {
		label: string;
		value: string;
		hint?: string;
		icon?: string;
		tone?: 'default' | 'good' | 'bad' | 'accent';
		children?: Snippet;
	} = $props();
</script>

<div class="stat tone-{tone}">
	<div class="stat-top">
		<span class="stat-label">{label}</span>
		{#if icon}<span class="stat-icon"><Icon name={icon} size={16} /></span>{/if}
	</div>
	<div class="stat-value">{value}</div>
	{#if hint}<p class="stat-hint">{hint}</p>{/if}
	{#if children}{@render children()}{/if}
</div>

<style>
	.stat {
		display: grid;
		gap: 6px;
		padding: 16px 18px;
		border: 1px solid color-mix(in srgb, var(--line) 72%, transparent);
		border-radius: 18px;
		background: var(--surf);
		box-shadow: var(--shadow);
		min-width: 0;
	}

	.stat-top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.stat-label {
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.02em;
		color: var(--t3);
		text-transform: uppercase;
	}

	.stat-icon {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 9px;
		background: var(--tint);
		color: var(--acc-t);
	}

	.stat-value {
		font-family: var(--font-display);
		font-size: clamp(1.35rem, 1.2rem + 0.8vw, 1.8rem);
		font-weight: 700;
		color: var(--t1);
		letter-spacing: -0.02em;
		overflow-wrap: anywhere;
	}

	.stat-hint {
		color: var(--t3);
		font-size: 0.82rem;
	}

	.tone-good .stat-icon {
		background: var(--good-tint);
		color: var(--good);
	}
	.tone-good .stat-value {
		color: var(--good);
	}
	.tone-bad .stat-icon {
		background: var(--bad-tint);
		color: var(--bad);
	}
	.tone-bad .stat-value {
		color: var(--bad);
	}
	.tone-accent .stat-icon {
		background: var(--tint2);
		color: var(--acc2-t);
	}
</style>
