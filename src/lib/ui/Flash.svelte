<script lang="ts">
	import Icon from './Icon.svelte';
	import type { FlashMessage } from './flash-type';

	let { flash }: { flash: FlashMessage | null } = $props();
	let current = $state<FlashMessage | null>(null);

	$effect(() => {
		current = flash;
		if (!flash) return;
		const timer = setTimeout(() => {
			current = null;
		}, 6500);
		return () => clearTimeout(timer);
	});
</script>

{#if current}
	<div
		class="toast {current.type}"
		role={current.type === 'error' ? 'alert' : 'status'}
		aria-live={current.type === 'error' ? 'assertive' : 'polite'}
	>
		<Icon name={current.type === 'error' ? 'alert' : 'check'} size={17} />
		<span>{current.message}</span>
		<button type="button" class="toast-close" onclick={() => (current = null)} aria-label="Dismiss">
			<Icon name="close" size={15} />
		</button>
	</div>
{/if}

<style>
	.toast-close {
		display: grid;
		place-items: center;
		width: 26px;
		height: 26px;
		margin-left: 4px;
		border: 0;
		border-radius: 8px;
		background: color-mix(in srgb, currentColor 14%, transparent);
		color: inherit;
		cursor: pointer;
		flex: 0 0 auto;
	}
</style>
