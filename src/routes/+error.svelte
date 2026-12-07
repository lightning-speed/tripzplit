<script lang="ts">
	import { page } from '$app/state';
	import Icon from '#lib/ui/Icon.svelte';
	import Logo from '#lib/ui/Logo.svelte';

	const title = $derived(
		page.status === 404
			? 'That page took a wrong turn'
			: page.status === 403
				? 'This trip is not yours to open'
				: page.status === 401
					? 'Please sign in'
					: 'Something went sideways'
	);
	const message = $derived(
		page.error?.message ||
			'The page could not be loaded. Try again, or head back to somewhere familiar.'
	);
</script>

<svelte:head>
	<title>{page.status} · {title} · tripzplit</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="wrap page error-page">
	<div class="card error-card">
		<Logo size={34} />
		<p class="error-code" aria-hidden="true">{page.status}</p>
		<h1>{title}</h1>
		<p class="muted">{message}</p>
		<div class="row" style="margin-top: 18px">
			<a class="btn" href="/app"><Icon name="home" size={17} /> Back to trips</a>
			<a class="btn ghost" href="/">Home</a>
			<button type="button" class="btn ghost" onclick={() => location.reload()}>Try again</button>
		</div>
		{#if page.status >= 500}
			<p class="small muted" style="margin-top: 14px">
				If this keeps happening, check <a href="/api/health">the health endpoint</a>.
			</p>
		{/if}
	</div>
</section>

<style>
	.error-page {
		display: grid;
		place-items: center;
		min-height: 62vh;
	}

	.error-card {
		max-width: 620px;
		display: grid;
		justify-items: start;
		gap: 10px;
	}

	.error-code {
		font-family: var(--font-display);
		font-size: 3.6rem;
		font-weight: 700;
		line-height: 1;
		color: var(--tint);
		-webkit-text-stroke: 1px var(--acc);
		margin: 6px 0;
	}
</style>
