<script lang="ts">
	import type { Snippet } from 'svelte';
	import Logo from './Logo.svelte';

	let { title, subtitle, children }: { title: string; subtitle: string; children: Snippet } =
		$props();
</script>

<section class="wrap page auth-page">
	<div class="auth-aside">
		<Logo size={36} />
		<h1>{title}</h1>
		<p>{subtitle}</p>
		<svg class="route-doodle" viewBox="0 0 420 120" fill="none" aria-hidden="true">
			<path
				d="M10 88c58-58 96 24 150-12s78-52 132-14 76 20 118-4"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				stroke-dasharray="3 9"
				opacity="0.45"
			/>
			<circle cx="10" cy="88" r="7" fill="currentColor" />
			<circle cx="160" cy="76" r="5" fill="currentColor" opacity="0.65" />
			<circle cx="292" cy="62" r="5" fill="currentColor" opacity="0.65" />
			<circle cx="410" cy="58" r="7" fill="currentColor" />
		</svg>
	</div>

	<div class="auth-card">{@render children()}</div>
</section>

<style>
	.auth-page {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 420px);
		gap: clamp(32px, 7vw, 88px);
		align-items: center;
		min-height: 68vh;
		padding-block: 48px 78px;
	}

	.auth-aside {
		display: grid;
		gap: 18px;
		justify-items: start;
		max-width: 30ch;
	}

	.auth-aside h1 {
		font-size: clamp(2.4rem, 1.8rem + 2.4vw, 3.9rem);
		line-height: 1.04;
		letter-spacing: -0.035em;
	}

	.auth-aside p {
		color: var(--t3);
		font-size: 1rem;
		line-height: 1.6;
		max-width: 38ch;
	}

	.route-doodle {
		width: min(420px, 100%);
		color: var(--acc);
		margin-top: 12px;
	}

	.auth-card {
		width: 100%;
		display: grid;
		gap: 14px;
		padding: 30px;
		border: 1px solid color-mix(in srgb, var(--line) 72%, transparent);
		border-radius: 24px;
		background: var(--surf);
		box-shadow: var(--shadow);
	}

	@media (max-width: 860px) {
		.auth-page {
			grid-template-columns: 1fr;
			gap: 26px;
			min-height: 0;
			padding-block: 34px 64px;
		}
		.auth-aside {
			max-width: 100%;
		}
		.auth-aside h1 {
			font-size: clamp(2rem, 8vw, 2.7rem);
		}
		.route-doodle {
			display: none;
		}
	}

	@media (max-width: 480px) {
		.auth-card {
			padding: 22px;
		}
	}
</style>
