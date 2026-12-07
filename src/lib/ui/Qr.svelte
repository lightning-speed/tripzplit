<script lang="ts">
	let { svg, label = 'UPI payment QR code' }: { svg: string; label?: string } = $props();
</script>

<div class="qr" role="img" aria-label={label}>
	{@html svg}
</div>

<style>
	.qr {
		display: inline-grid;
		place-items: center;
		width: 152px;
		height: 152px;
		padding: 10px;
		border-radius: 16px;
		background: #fff;
		border: 1px solid var(--line);
	}

	.qr :global(svg) {
		width: 100%;
		height: 100%;
		display: block;
	}
</style>
