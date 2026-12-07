<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from './Icon.svelte';

	type Mode = 'system' | 'light' | 'dark';
	const order: Mode[] = ['system', 'light', 'dark'];
	let mode = $state<Mode>('system');

	onMount(() => {
		const saved = localStorage.getItem('tripzplit-theme');
		if (saved === 'light' || saved === 'dark') mode = saved;
	});

	const label = $derived(
		mode === 'system' ? 'System theme' : mode === 'light' ? 'Light theme' : 'Dark theme'
	);

	function apply(next: Mode) {
		mode = next;
		if (next === 'system') {
			delete document.documentElement.dataset.theme;
		} else {
			document.documentElement.dataset.theme = next;
		}
		localStorage.setItem('tripzplit-theme', next);
	}

	function cycle() {
		apply(order[(order.indexOf(mode) + 1) % order.length]);
	}
</script>

<button
	type="button"
	class="theme-toggle"
	onclick={cycle}
	aria-label="{label}. Switch theme"
	title={label}
>
	<Icon name={mode === 'system' ? 'monitor' : mode === 'light' ? 'sun' : 'moon'} size={18} />
</button>

<style>
	.theme-toggle {
		display: inline-grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border: 1px solid var(--line);
		border-radius: 12px;
		background: var(--surf);
		color: var(--t2);
		cursor: pointer;
		transition:
			background 0.18s var(--e),
			color 0.18s var(--e),
			transform 0.18s var(--spr);
	}

	.theme-toggle:hover {
		background: var(--hov);
		color: var(--t1);
	}

	.theme-toggle:active {
		transform: scale(0.94);
	}
</style>
