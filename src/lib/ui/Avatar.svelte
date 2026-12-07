<script lang="ts">
	import { stableHash } from '#lib/domain/money';
	import type { Member } from '#lib/domain/types';

	let {
		name,
		hue,
		size = 'md',
		ring = false,
		member
	}: {
		name?: string;
		hue?: number | null;
		size?: 'sm' | 'md' | 'lg' | 'xl';
		ring?: boolean;
		member?: Pick<Member, 'displayName' | 'userId'>;
	} = $props();

	const display = $derived(name ?? member?.displayName ?? '?');
	const seed = $derived(member ? stableHash(member.userId) : stableHash(display));
	const tone = $derived(hue ?? seed % 360);

	// A blocky polygon with slightly randomised row widths and offsets. The
	// seed comes from the member id, so the "random" picture is stable for a
	// person across reloads and devices.
	const rows = $derived.by(() => {
		let state = seed || 1;
		const random = () => {
			state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
			return state / 0x100000000;
		};
		const base = [2, 4, 6, 8, 8, 6, 4, 2];
		const lean = Math.floor(random() * 3) - 1;
		return base.map((width, y) => {
			const jitter = y > 0 && y < base.length - 1 ? Math.floor(random() * 3) - 1 : 0;
			const filled = Math.max(2, Math.min(8, width + jitter));
			const centre = Math.floor((8 - filled) / 2) + (y < 4 ? lean : -lean);
			return {
				y,
				x: Math.max(0, Math.min(8 - filled, centre)),
				width: filled
			};
		});
	});
</script>

<span
	class="avatar {size} {ring ? 'ring' : ''}"
	style="--av-h: {tone}"
	aria-hidden="true"
	title={display}
>
	<svg viewBox="0 0 8 8" shape-rendering="crispEdges" focusable="false">
		{#each rows as row (row.y)}
			<rect
				x={row.x}
				y={row.y}
				width={row.width}
				height="1"
				fill="hsl({tone} 68% {row.y < 4 ? 62 : 50}%)"
			/>
			{#if row.y > 4 && row.width > 2}
				<rect x={row.x + row.width - 1} y={row.y} width="1" height="1" fill="hsl({tone} 62% 36%)" />
			{/if}
		{/each}
		<rect x={rows[1]?.x ?? 2} y="1" width="1" height="1" fill="hsl({tone} 88% 82%)" />
	</svg>
</span>

<style>
	.avatar svg {
		display: block;
		width: 78%;
		height: 78%;
	}

	.avatar.ring {
		box-shadow:
			0 0 0 1px var(--line),
			0 0 0 4px color-mix(in srgb, var(--acc) 20%, transparent);
	}
</style>
