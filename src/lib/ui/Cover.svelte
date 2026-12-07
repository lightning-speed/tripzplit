<script lang="ts">
	import type { TripCover } from '#lib/domain/types';

	let {
		cover,
		height = 150,
		label
	}: { cover: TripCover; height?: number; label?: string } = $props();
</script>

<div
	class="cover cover-{cover}"
	style="--cover-h: {height}px"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	<svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
		{#if cover === 'mountains'}
			<path d="M0 150 84 52l42 54 34-38 70 82Z" fill="currentColor" opacity="0.4" />
			<path d="M196 150l62-78 50 54 34-30 58 54Z" fill="currentColor" opacity="0.3" />
			<circle cx="322" cy="38" r="17" fill="currentColor" opacity="0.75" />
		{:else if cover === 'coast'}
			<circle cx="310" cy="42" r="24" fill="currentColor" opacity="0.8" />
			<path
				d="M0 106c46-16 70 14 116 0s70 14 116 0 70 14 116 0 52 10 52 10v44H0Z"
				fill="currentColor"
				opacity="0.34"
			/>
			<path
				d="M0 124c46-14 70 12 116 0s70 12 116 0 70 12 116 0"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				opacity="0.65"
			/>
		{:else if cover === 'desert'}
			<circle cx="300" cy="46" r="26" fill="currentColor" opacity="0.8" />
			<path d="M0 122c66-30 116 4 178-14s112-2 222 18v34H0Z" fill="currentColor" opacity="0.32" />
			<path d="M0 138c76-22 130 10 200-8s130 0 200 16v14H0Z" fill="currentColor" opacity="0.45" />
		{:else if cover === 'city'}
			<path
				d="M28 150V88h26v62Zm34 0V64h32v86Zm40 0v-42h24v42Zm32 0V76h36v74Zm44 0V52h30v98Zm38 0v-58h27v58Zm35 0V70h34v80Zm42 0v-36h24v36Z"
				fill="currentColor"
				opacity="0.4"
			/>
			<circle cx="304" cy="34" r="15" fill="currentColor" opacity="0.7" />
		{:else if cover === 'forest'}
			<path
				d="m58 148 34-78 34 78Zm52 0 26-104 42 104Zm48 0 34-64 34 64Zm60 0 22-84 36 84Z"
				fill="currentColor"
				opacity="0.42"
			/>
			<circle cx="318" cy="36" r="17" fill="currentColor" opacity="0.65" />
		{:else}
			<circle
				cx="200"
				cy="80"
				r="52"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				opacity="0.6"
			/>
			<circle
				cx="200"
				cy="80"
				r="36"
				fill="none"
				stroke="currentColor"
				stroke-width="1.2"
				opacity="0.48"
			/>
			<path d="M200 26v108M146 80h108" stroke="currentColor" stroke-width="1" opacity="0.4" />
			<path d="m235 45-24 70-46 16 24-70Z" fill="currentColor" opacity="0.6" />
			<circle cx="200" cy="80" r="4" fill="currentColor" opacity="0.95" />
		{/if}
	</svg>
</div>

<style>
	.cover {
		position: relative;
		height: var(--cover-h);
		border-radius: var(--radius-sm);
		overflow: hidden;
		background: linear-gradient(135deg, hsl(var(--h) 70% 42%), hsl(var(--h2) 78% 46%));
		color: #fff;
		isolation: isolate;
		box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.18);
	}

	.cover::after {
		content: '';
		position: absolute;
		inset: 0;
		background:
			radial-gradient(120% 95% at 10% 0%, rgb(255 255 255 / 0.38), transparent 58%),
			linear-gradient(to top, rgb(9 7 24 / 0.34), transparent 58%);
		pointer-events: none;
	}

	.cover svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.cover-compass {
		background: linear-gradient(135deg, #4c1d95 0%, #7c3aed 48%, #db2777 100%);
		color: #fdf4ff;
	}

	.cover-mountains {
		background: linear-gradient(135deg, #0f766e 0%, #1d4ed8 55%, #312e81 100%);
		color: #ecfeff;
	}

	.cover-coast {
		background: linear-gradient(135deg, #075985 0%, #0891b2 45%, #f59e0b 100%);
		color: #f0f9ff;
	}

	.cover-desert {
		background: linear-gradient(135deg, #b45309 0%, #f97316 48%, #e11d48 100%);
		color: #fff7ed;
	}

	.cover-city {
		background: linear-gradient(135deg, #1e3a8a 0%, #6d28d9 52%, #db2777 100%);
		color: #eef2ff;
	}

	.cover-forest {
		background: linear-gradient(135deg, #14532d 0%, #15803d 46%, #65a30d 100%);
		color: #f0fdf4;
	}
</style>
