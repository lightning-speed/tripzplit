<script lang="ts">
	import { onMount } from 'svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import ShowcaseMock from '#lib/ui/ShowcaseMock.svelte';

	const steps = [
		{
			id: 'route',
			icon: 'route',
			title: 'The route, end to end.',
			body: 'Add stops, arrival times and travel modes. Everyone sees the same plan, from first pickup to the last night.',
			detail: '4 stops · 6 days · one shared plan'
		},
		{
			id: 'splits',
			icon: 'calendar',
			title: 'Splits that follow the calendar.',
			body: 'Someone who joins on Day 4 only shares the bills from Day 4. Late arrivals and early departures are handled automatically.',
			detail: 'Neha joins Day 4 · earlier bills excluded'
		},
		{
			id: 'balances',
			icon: 'wallet',
			title: 'Balances that stay readable.',
			body: 'Every expense updates what each person paid, used and still owes. The maths stays in whole paise, never floating point.',
			detail: '₹12,600 tracked · zero rounding drift'
		},
		{
			id: 'activity',
			icon: 'clock',
			title: 'A record that explains itself.',
			body: 'Adding, editing or removing something leaves a timestamped entry with who did it and when.',
			detail: 'Every change is kept in the activity log'
		},
		{
			id: 'settle',
			icon: 'check',
			title: 'Fewer payments, then a clean close.',
			body: 'Balances are netted into a short set of transfers. Closing the trip freezes the result and retires the invite code.',
			detail: '7 raw debts → 3 payments'
		}
	];

	let active = $state(0);
	let stepsEl = $state<HTMLOListElement | null>(null);

	onMount(() => {
		if (!stepsEl || !window.matchMedia('(min-width: 961px)').matches) return;
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (!entry.isIntersecting) continue;
					const index = Number((entry.target as HTMLElement).dataset.index);
					if (Number.isInteger(index)) active = index;
				}
			},
			{ rootMargin: '-40% 0px -40% 0px', threshold: 0 }
		);
		for (const item of stepsEl.querySelectorAll<HTMLElement>('.step')) {
			observer.observe(item);
		}
		return () => observer.disconnect();
	});

	// On phones the steps become a horizontal scroller. Track the card nearest
	// the centre so the dots and the card state stay in sync.
	let scrollFrame = 0;
	function onStepsScroll() {
		if (!stepsEl || stepsEl.scrollWidth <= stepsEl.clientWidth + 4 || scrollFrame) return;
		scrollFrame = requestAnimationFrame(() => {
			scrollFrame = 0;
			if (!stepsEl) return;
			const center = stepsEl.getBoundingClientRect().left + stepsEl.clientWidth / 2;
			let best = active;
			let bestDistance = Infinity;
			Array.from(stepsEl.children).forEach((child, index) => {
				const rect = child.getBoundingClientRect();
				const distance = Math.abs(rect.left + rect.width / 2 - center);
				if (distance < bestDistance) {
					bestDistance = distance;
					best = index;
				}
			});
			active = best;
		});
	}

	function goToStep(index: number) {
		if (!stepsEl) return;
		const item = stepsEl.children[index] as HTMLElement | undefined;
		if (!item) return;
		const left =
			item.getBoundingClientRect().left - stepsEl.getBoundingClientRect().left + stepsEl.scrollLeft;
		const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		stepsEl.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
		active = index;
	}
</script>

<section class="showcase" aria-labelledby="showcase-title">
	<div class="wrap">
		<header class="showcase-head">
			<p class="eyebrow">A closer look</p>
			<h2 id="showcase-title">From first stop to final settlement.</h2>
			<p class="lede">Scroll to see how the plan and the money stay in sync.</p>
		</header>

		<div class="showcase-grid">
			<div class="stage-col">
				<div class="stage" aria-hidden="true">
					{#each steps as step, index (step.id)}
						<div class="stage-panel" class:active={active === index}>
							<ShowcaseMock panel={index} />
						</div>
					{/each}
					<div class="stage-progress">
						{#each steps as step, index (step.id)}
							<span class:active={active === index}></span>
						{/each}
					</div>
				</div>
			</div>

			<ol class="steps" bind:this={stepsEl} onscroll={onStepsScroll} aria-label="Feature tour">
				{#each steps as step, index (step.id)}
					<li class="step" class:active={active === index} data-index={index}>
						<div
							class="step-inner"
							onclick={() => (active = index)}
							onkeydown={(e) => {
								if (e.key === 'Enter' || e.key === ' ') {
									e.preventDefault();
									active = index;
								}
							}}
							role="button"
							tabindex="0"
						>
							<span class="step-count">0{index + 1}</span>
							<h3>{step.title}</h3>
							<p>{step.body}</p>
							<p class="step-detail"><Icon name={step.icon} size={14} /> {step.detail}</p>
							<div class="step-visual" aria-hidden="true">
								<ShowcaseMock panel={index} />
							</div>
						</div>
					</li>
				{/each}
			</ol>

			<div class="mobile-nav">
				<p>Swipe to explore</p>
				<div class="mobile-dots">
					{#each steps as step, index (step.id)}
						<button
							type="button"
							class:active={active === index}
							aria-label="Show step {index + 1}: {step.title}"
							aria-pressed={active === index}
							onclick={() => goToStep(index)}
						></button>
					{/each}
				</div>
			</div>
		</div>
	</div>
</section>

<style>
	.showcase {
		position: relative;
		padding-block: clamp(68px, 8vw, 112px) clamp(28px, 4vw, 48px);
		border-top: 1px solid color-mix(in srgb, var(--line) 55%, transparent);
		background:
			radial-gradient(
				70% 48% at 18% 0%,
				color-mix(in srgb, var(--tint) 60%, transparent),
				transparent 70%
			),
			linear-gradient(180deg, color-mix(in srgb, var(--surf) 45%, transparent), transparent 38%);
	}

	.showcase-head {
		display: grid;
		gap: 10px;
		max-width: 620px;
		margin-bottom: clamp(38px, 6vw, 68px);
	}

	.eyebrow {
		font-size: 0.72rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.13em;
		color: var(--acc2-t);
	}

	.showcase-head h2 {
		font-size: clamp(1.9rem, 1.5rem + 1.6vw, 3rem);
		letter-spacing: -0.03em;
	}

	.lede {
		color: var(--t3);
		font-size: 1rem;
		max-width: 48ch;
	}

	.showcase-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
		gap: clamp(40px, 6vw, 84px);
		align-items: start;
	}

	.stage-col {
		position: sticky;
		top: calc(64px + env(safe-area-inset-top) + 26px);
		z-index: 20;
	}

	.stage {
		position: relative;
		height: 490px;
		padding-bottom: 28px;
	}

	.stage-panel {
		position: absolute;
		inset: 0 0 28px;
		opacity: 0;
		visibility: hidden;
		transform: translateY(16px) scale(0.985);
		transition:
			opacity 0.45s var(--e),
			transform 0.45s var(--e),
			visibility 0.45s;
	}

	.stage-panel.active {
		opacity: 1;
		visibility: visible;
		transform: none;
	}

	.stage-progress {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		justify-content: center;
		gap: 5px;
	}

	.stage-progress span {
		width: 16px;
		height: 3px;
		border-radius: 2px;
		background: var(--line);
		transition:
			width 0.35s var(--e),
			background 0.35s var(--e);
	}

	.stage-progress span.active {
		width: 28px;
		background: var(--acc);
	}

	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.step {
		display: flex;
		align-items: center;
		min-height: 54vh;
		opacity: 0.4;
		transition: opacity 0.35s var(--e);
		cursor: pointer;
	}

	.step:hover {
		opacity: 0.78;
	}

	.step.active {
		opacity: 1;
	}

	.step:last-child {
		min-height: 46vh;
	}

	.step-inner {
		width: 100%;
		padding-block: 6vh;
		border-top: 1px solid color-mix(in srgb, var(--line) 72%, transparent);
	}

	.step:last-child .step-inner {
		border-bottom: 1px solid color-mix(in srgb, var(--line) 72%, transparent);
		padding-bottom: 9vh;
	}

	.step-count {
		display: block;
		margin-bottom: 13px;
		font-size: 0.7rem;
		font-weight: 800;
		letter-spacing: 0.12em;
		color: var(--t3);
	}

	.step.active .step-count {
		color: var(--acc2-t);
	}

	.step h3 {
		font-size: clamp(1.35rem, 1.2rem + 0.5vw, 1.7rem);
	}

	.step p {
		margin-top: 10px;
		max-width: 40ch;
		color: var(--t3);
		font-size: 0.94rem;
		line-height: 1.65;
	}

	.step .step-detail {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 14px;
		color: var(--t2);
		font-size: 0.76rem;
		font-weight: 700;
	}

	.step-detail :global(svg) {
		flex: 0 0 auto;
		color: var(--acc2);
	}

	.step-visual,
	.mobile-nav {
		display: none;
	}

	@media (max-width: 960px) {
		.showcase {
			padding-block: 48px 40px;
		}

		.showcase-head {
			margin-bottom: 26px;
		}

		.showcase-grid {
			display: block;
		}

		.stage-col {
			display: none;
		}

		.steps {
			display: flex;
			align-items: stretch;
			gap: 14px;
			margin-inline: -16px;
			padding: 4px 16px 8px;
			overflow-x: auto;
			overscroll-behavior-x: contain;
			scroll-snap-type: x mandatory;
			scrollbar-width: none;
		}

		.steps::-webkit-scrollbar {
			display: none;
		}

		.step,
		.step:hover,
		.step:last-child {
			display: block;
			flex: 0 0 min(88vw, 380px);
			min-height: 0;
			opacity: 1;
			cursor: default;
			scroll-snap-align: start;
		}

		.step-inner,
		.step:last-child .step-inner {
			display: flex;
			flex-direction: column;
			height: 100%;
			padding: 16px;
			border: 1px solid color-mix(in srgb, var(--line) 82%, transparent);
			border-radius: 22px;
			background: var(--surf);
			box-shadow: var(--shadow);
		}

		.step h3 {
			font-size: 1.28rem;
		}

		.step p {
			max-width: none;
			font-size: 0.9rem;
			line-height: 1.6;
		}

		.step .step-detail {
			margin-top: 12px;
		}

		.step-visual {
			order: -1;
			display: block;
			height: 440px;
			margin: -2px -2px 16px;
		}

		.mobile-nav {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 14px;
			margin-top: 14px;
			padding-inline: 2px;
		}

		.mobile-nav p {
			font-size: 0.72rem;
			font-weight: 700;
			letter-spacing: 0.08em;
			text-transform: uppercase;
			color: var(--t3);
		}

		.mobile-dots {
			display: flex;
			gap: 2px;
		}

		.mobile-dots button {
			width: 28px;
			height: 28px;
			padding: 0;
			border: 0;
			border-radius: 999px;
			background: transparent;
			cursor: pointer;
			position: relative;
		}

		.mobile-dots button::before {
			content: '';
			position: absolute;
			left: 50%;
			top: 50%;
			width: 10px;
			height: 10px;
			transform: translate(-50%, -50%);
			border-radius: 999px;
			background: var(--line);
			transition:
				width 0.25s var(--e),
				background 0.25s var(--e);
		}

		.mobile-dots button.active::before {
			width: 18px;
			background: var(--acc);
		}
	}

	@media (max-width: 360px) {
		.step-visual {
			height: 410px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.stage-panel,
		.step,
		.stage-progress span,
		.mobile-dots button {
			transition: none;
		}
	}
</style>
