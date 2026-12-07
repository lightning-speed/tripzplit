<script lang="ts">
	import Icon from './Icon.svelte';

	let {
		text,
		label = 'Copy',
		copiedLabel = 'Copied',
		class: klass = 'btn ghost sm'
	}: { text: string; label?: string; copiedLabel?: string; class?: string } = $props();

	let status = $state<'idle' | 'copied' | 'failed'>('idle');
	let timer: ReturnType<typeof setTimeout> | undefined;

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			status = 'copied';
		} catch {
			status = 'failed';
		}
		clearTimeout(timer);
		timer = setTimeout(() => (status = 'idle'), 2200);
	}
</script>

<button type="button" class={klass} aria-label={label} title={label} onclick={copy}>
	<Icon name={status === 'copied' ? 'check' : status === 'failed' ? 'alert' : 'copy'} size={15} />
	{status === 'copied' ? copiedLabel : status === 'failed' ? 'Copy failed' : label}
	<span class="sr-only" aria-live="polite">{status === 'copied' ? 'Copied to clipboard' : ''}</span>
</button>
