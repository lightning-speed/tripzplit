<script lang="ts">
	let { size = 38, wordmark = true }: { size?: number; wordmark?: boolean } = $props();
</script>

<span class="logo" style="--logo-size: {size}px">
	<span class="logo-mark" aria-hidden="true">
		<img src="/app-icon.svg" alt="" width={size} height={size} />
	</span>
	{#if wordmark}
		<span class="logo-word">tripzplit</span>
	{/if}
</span>

<style>
	.logo {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		color: var(--t1);
	}

	.logo-mark {
		display: inline-flex;
		width: var(--logo-size);
		height: var(--logo-size);
		overflow: hidden;
		border-radius: 6px;
		box-shadow: 0 10px 24px -16px var(--sh);
		flex: 0 0 auto;
	}

	.logo-mark img {
		display: block;
		width: 100%;
		height: 100%;
	}

	.logo-word {
		font-family: var(--font-display);
		font-size: calc(var(--logo-size) * 0.47);
		font-weight: 700;
		letter-spacing: -0.03em;
		line-height: 1;
	}

	@media (max-width: 470px) {
		.logo {
			gap: 8px;
		}

		.logo-mark {
			width: 32px;
			height: 32px;
			border-radius: 5px;
		}

		.logo-word {
			font-size: 1.02rem;
		}
	}
</style>
