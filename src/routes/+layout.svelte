<script lang="ts">
	import '../app.css';
	import { page, navigating } from '$app/state';
	import Doodles from '#lib/ui/Doodles.svelte';
	import Flash from '#lib/ui/Flash.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Logo from '#lib/ui/Logo.svelte';
	import PageSkeleton from '#lib/ui/PageSkeleton.svelte';
	import ThemeToggle from '#lib/ui/ThemeToggle.svelte';
	import Avatar from '#lib/ui/Avatar.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const onApp = $derived(page.url.pathname.startsWith('/app'));
	let menuOpen = $state(false);
	let lastPath = '';

	const skeletonKind = $derived.by(() => {
		const to = navigating.to?.url.pathname ?? '';
		if (!to) return 'dashboard' as const;
		if (to === '/app') return 'dashboard' as const;
		if (
			to === '/app/new' ||
			to.startsWith('/app/settings') ||
			to.startsWith('/login') ||
			to.startsWith('/signup') ||
			to.startsWith('/join')
		) {
			return 'form' as const;
		}
		if (/^\/app\/[^/]+$/.test(to) || to.includes('/analysis') || to.includes('/balances')) {
			return 'trip' as const;
		}
		return 'list' as const;
	});

	$effect(() => {
		const pathname = page.url.pathname;
		if (pathname !== lastPath) {
			lastPath = pathname;
			menuOpen = false;
		}
	});

	$effect(() => {
		if (typeof window !== 'undefined') {
			if (data.user) {
				try {
					localStorage.setItem('tripzplit_session', JSON.stringify(data.user));
				} catch {
					/* storage blocked: continue without local cache */
				}
			} else {
				try {
					localStorage.removeItem('tripzplit_session');
				} catch {
					/* storage blocked: nothing to clear */
				}
			}
		}
	});

	function handleLogout() {
		if (typeof window !== 'undefined') {
			try {
				localStorage.removeItem('tripzplit_session');
			} catch {
				/* storage blocked: session cookies still clear on logout */
			}
		}
	}
</script>

<svelte:window
	onkeydown={(event: KeyboardEvent) => {
		if (event.key === 'Escape' && menuOpen) menuOpen = false;
	}}
/>

<a class="skip" href="#main">Skip to content</a>
<Doodles />
<Flash flash={data.flash} />

<header class="site-header">
	<div class="wrap">
		<a class="brand" href={data.user ? '/app' : '/'} aria-label="tripzplit home">
			<Logo />
		</a>

		<nav class="main-nav" class:open={menuOpen} id="main-menu" aria-label="Main">
			{#if data.user}
				<a
					class="nav-link nav-dashboard"
					href="/app"
					aria-current={page.url.pathname === '/app' ? 'page' : undefined}
				>
					<Icon name="home" size={17} /><span>Dashboard</span>
				</a>
				<a
					class="nav-link"
					href="/app/new"
					aria-current={page.url.pathname === '/app/new' ? 'page' : undefined}
				>
					<Icon name="plus" size={17} /><span>New trip</span>
				</a>
				<a
					class="nav-link"
					href="/join"
					aria-current={page.url.pathname.startsWith('/join') ? 'page' : undefined}
				>
					<Icon name="link" size={17} /><span>Join</span>
				</a>
				<span class="nav-sep" aria-hidden="true"></span>
				<span class="nav-theme"><ThemeToggle /></span>
				<a class="nav-user" href="/app/settings" aria-label="Account settings">
					<Avatar name={data.user.name || 'Traveller'} size="sm" />
					<span>{data.user.name || 'Traveller'}</span>
				</a>
				<form method="POST" action="/logout" class="inline-form" onsubmit={handleLogout}>
					<button class="nav-link nav-signout" type="submit" aria-label="Sign out" title="Sign out">
						<span>Sign Out</span><Icon name="logout" size={17} />
					</button>
				</form>
			{:else}
				<a class="nav-link" href="/join"><Icon name="link" size={17} /><span>Join a trip</span></a>
				<span class="nav-theme"><ThemeToggle /></span>
				<a class="nav-link" href="/login">Sign in</a>
				<a class="btn sm" href="/signup">Get started</a>
			{/if}
		</nav>

		<button
			class="menu-toggle"
			class:open={menuOpen}
			type="button"
			aria-label={menuOpen ? 'Close menu' : 'Open menu'}
			aria-expanded={menuOpen}
			aria-controls="main-menu"
			onclick={() => (menuOpen = !menuOpen)}
		>
			<span></span><span></span><span></span>
		</button>
	</div>
</header>

{#if navigating.to}
	<div class="nav-progress" aria-hidden="true"><span class="nav-progress-bar"></span></div>
{/if}

<main id="main" class:has-app-shell={onApp}>
	{#if navigating.to}
		<PageSkeleton kind={skeletonKind} />
	{:else}
		{@render children()}
	{/if}
</main>

{#if !onApp}
	<footer class="site-footer">
		<div class="wrap">
			<div class="footer-brand">
				<Logo size={30} />
				<p>Plan the route. Share the costs. Settle in fewer payments.</p>
			</div>
			<div class="footer-links">
				<a href="/">Home</a>
				<a href="/join">Join a trip</a>
				{#if data.user}<a href="/app/settings">Settings</a>{:else}<a href="/login">Sign in</a>{/if}
				<a href="/api/health">Health</a>
			</div>
			<p class="footer-note">
				Money is stored as integer minor units and never touches an LLM. Demo trips are fresh copies
				of the verified Rajasthan scenario.
			</p>
		</div>
	</footer>
{/if}

<style>
	main {
		display: block;
		min-height: 60vh;
	}

	.inline-form {
		display: inline;
		margin: 0;
	}

	.nav-link.nav-signout {
		border: 0;
		background: transparent;
		color: var(--bad);
		font-family: inherit;
		cursor: pointer;
	}

	/* Laptops and desktops show the exit icon only; phones add the label so the
	   control is obvious inside the dropdown menu. */
	.nav-link.nav-signout span {
		display: none;
	}

	.nav-link.nav-signout:hover {
		background: var(--bad-tint);
		color: var(--bad);
	}

	.nav-sep {
		width: 1px;
		height: 22px;
		background: var(--line);
		margin-inline: 4px;
	}

	.nav-theme {
		display: inline-flex;
		align-items: center;
	}

	.menu-toggle {
		display: none;
	}

	.site-footer {
		margin-top: 36px;
		padding: 28px 0 calc(28px + env(safe-area-inset-bottom));
		border-top: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
		background: color-mix(in srgb, var(--surf) 62%, transparent);
	}

	.site-footer .wrap {
		display: flex;
		gap: 18px;
		align-items: flex-start;
		flex-wrap: wrap;
	}

	.footer-brand {
		display: grid;
		gap: 6px;
		max-width: 32ch;
	}

	.footer-brand p {
		color: var(--t3);
		font-size: 0.84rem;
	}

	.footer-links {
		display: flex;
		gap: 16px;
		margin-left: auto;
		flex-wrap: wrap;
		font-size: 0.84rem;
		font-weight: 600;
	}

	.footer-links a {
		color: var(--t2);
		text-decoration: none;
		padding: 12px 4px;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
	}

	.footer-links a:hover {
		color: var(--acc-t);
	}

	.footer-note {
		width: 100%;
		color: var(--t3);
		font-size: 0.76rem;
		max-width: 80ch;
		margin-top: 4px;
	}

	@media (max-width: 760px) {
		.nav-sep {
			display: none;
		}

		.nav-theme {
			display: none;
		}

		/* Phone menu order: profile first, then Dashboard, then the rest. */
		.main-nav > .nav-user {
			order: 1;
		}

		.main-nav > .nav-dashboard {
			order: 2;
		}

		.main-nav > .nav-link:not(.nav-dashboard),
		.main-nav > .btn.sm {
			order: 3;
		}

		.main-nav > .inline-form {
			order: 4;
		}

		.nav-link.nav-signout span {
			display: inline;
		}

		.menu-toggle {
			display: inline-grid;
			place-content: center;
			gap: 4px;
			width: 44px;
			height: 44px;
			margin-left: auto;
			padding: 0;
			border: 1px solid var(--line);
			border-radius: 12px;
			background: var(--surf);
			cursor: pointer;
		}

		.menu-toggle span {
			display: block;
			width: 18px;
			height: 2px;
			border-radius: 2px;
			background: var(--t1);
			transition: transform 0.2s var(--e);
		}

		.menu-toggle.open span:first-child {
			transform: translateY(6px) rotate(45deg);
		}

		.menu-toggle.open span:nth-child(2) {
			opacity: 0;
		}

		.menu-toggle.open span:last-child {
			transform: translateY(-6px) rotate(-45deg);
		}

		.site-footer {
			padding-bottom: calc(24px + env(safe-area-inset-bottom));
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.menu-toggle span {
			transition: none;
		}
	}
</style>
