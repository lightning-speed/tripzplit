<script lang="ts">
	import Avatar from '#lib/ui/Avatar.svelte';
	import FeatureShowcase from '#lib/ui/FeatureShowcase.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const startHref = $derived(data.user ? '/app/new' : '/signup?next=%2Fapp%2Fnew');
</script>

<svelte:head>
	<title>tripzplit — plan the trip, split the bill</title>
	<meta
		name="description"
		content="A collaborative trip planner with shared expenses, fair splits for late joiners, live balances and simple settlement."
	/>
	<meta property="og:title" content="tripzplit — plan the trip, split the bill" />
	<meta
		property="og:description"
		content="Plan a multi-stop route, track shared costs and settle the group in fewer payments."
	/>
</svelte:head>

<section class="wrap hero">
	<div class="hero-copy">
		<h1>Plan the route.<br /><span class="grad">Split the bill.</span></h1>
		<p class="lede">
			Multi-stop trips and shared expenses in one place. Fair splits when someone joins late or
			leaves early, with balances everyone can check.
		</p>
		<div class="hero-actions">
			<a class="btn" href={startHref}><Icon name="plus" size={18} /> Start a trip</a>
			{#if !data.user}
				<a class="btn ghost" href="/login">Sign in</a>
			{/if}
			<a class="quiet-link" href="/join">Have an invite code? <Icon name="chevron" size={14} /></a>
		</div>
		<form method="POST" action="/demo" class="demo-link">
			<button type="submit" class="link-btn">Explore a sample trip</button>
		</form>
	</div>

	<div
		class="trip-preview"
		role="img"
		aria-label="Sample trip: four travellers, a six-day Rajasthan route, settling in three payments."
	>
		<p class="preview-meta">4 travellers · 6 days</p>
		<h2>Rajasthan, slowly</h2>
		<p class="preview-route">
			Delhi <span>→</span> Jaipur <span>→</span> Ajmer <span>→</span> Udaipur
		</p>
		<div class="preview-people">
			<Avatar name="Aman" hue={10} size="sm" ring />
			<Avatar name="Riya" hue={140} size="sm" ring />
			<Avatar name="Karan" hue={240} size="sm" ring />
			<Avatar name="Neha" hue={320} size="sm" ring />
			<span class="preview-note">Neha joined on Day 4</span>
		</div>
		<div class="preview-settle">
			<span>Settlement</span>
			<strong>3 payments</strong>
		</div>
	</div>
</section>

{#if !data.configured}
	<div class="wrap" style="padding-bottom: 32px">
		<div class="alert warn">
			<Icon name="alert" size={17} />
			<span>
				The backend is not configured in this environment. Set APPWRITE_API_KEY to use live data.
			</span>
		</div>
	</div>
{/if}

<FeatureShowcase />

<style>
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 0.92fr) minmax(0, 1.08fr);
		gap: clamp(32px, 6vw, 72px);
		align-items: center;
		min-height: min(720px, calc(100dvh - 130px));
		padding-block: clamp(40px, 7vw, 80px);
	}

	.hero-copy {
		display: grid;
		gap: 18px;
		justify-items: start;
	}

	.hero h1 {
		font-size: clamp(2.8rem, 2rem + 3vw, 4.6rem);
		line-height: 1.02;
		letter-spacing: -0.04em;
	}

	.grad {
		background: linear-gradient(100deg, var(--acc), var(--acc2));
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
	}

	.lede {
		max-width: 44ch;
		color: var(--t3);
		font-size: 1.05rem;
		line-height: 1.65;
	}

	.hero-actions {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
		margin-top: 4px;
	}

	.quiet-link {
		color: var(--t3);
		font-size: 0.86rem;
		font-weight: 600;
		text-decoration: none;
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 8px 4px;
	}

	.quiet-link:hover {
		color: var(--acc-t);
	}

	.demo-link {
		margin-top: -8px;
	}

	.demo-link .link-btn {
		font-size: 0.84rem;
		color: var(--t3);
		font-weight: 600;
		text-decoration: none;
	}

	.demo-link .link-btn:hover {
		color: var(--acc-t);
	}

	.trip-preview {
		display: grid;
		gap: 14px;
		padding: 26px;
		border: 1px solid color-mix(in srgb, var(--line) 75%, transparent);
		border-radius: 26px;
		background:
			radial-gradient(120% 130% at 100% 0%, var(--tint2), transparent 58%),
			linear-gradient(160deg, var(--tint), var(--surf) 60%);
		box-shadow: 0 36px 80px -50px var(--sh);
		transform: rotate(1.2deg);
	}

	.preview-meta {
		font-size: 0.76rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--acc2-t);
	}

	.trip-preview h2 {
		font-size: 1.55rem;
		margin-top: 4px;
	}

	.preview-route {
		color: var(--t3);
		font-size: 0.88rem;
		font-weight: 600;
	}

	.preview-route span {
		color: var(--acc2);
		padding-inline: 3px;
	}

	.preview-people {
		display: flex;
		align-items: center;
		gap: 0;
		margin-top: 4px;
	}

	.preview-people :global(.avatar) {
		margin-left: -8px;
	}

	.preview-people :global(.avatar:first-child) {
		margin-left: 0;
	}

	.preview-note {
		margin-left: 10px;
		font-size: 0.78rem;
		color: var(--t3);
	}

	.preview-settle {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding-top: 14px;
		border-top: 1px dashed var(--line);
		font-size: 0.88rem;
		color: var(--t3);
	}

	.preview-settle strong {
		color: var(--good);
	}

	@media (max-width: 900px) {
		.hero {
			grid-template-columns: 1fr;
			min-height: 0;
			gap: 34px;
			padding-block: 38px 54px;
		}
		.trip-preview {
			max-width: 480px;
			transform: none;
		}
	}

	@media (max-width: 620px) {
		.hero h1 {
			font-size: clamp(2.4rem, 10vw, 3.2rem);
		}
		.lede {
			font-size: 0.98rem;
		}
	}
</style>
