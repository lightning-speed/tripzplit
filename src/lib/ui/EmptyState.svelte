<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let {
		icon = 'sparkles',
		title,
		text,
		children
	}: { icon?: string; title: string; text?: string; children?: Snippet } = $props();
</script>

<div class="empty">
	<span class="empty-icon"><Icon name={icon} size={26} /></span>
	<h3>{title}</h3>
	{#if text}<p>{text}</p>{/if}
	{#if children}<div class="empty-actions">{@render children()}</div>{/if}
</div>

<style>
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

	.empty-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 10px;
		justify-content: center;
		margin-top: 8px;
	}
</style>
