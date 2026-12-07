<div class="doodle" aria-hidden="true">
	<svg class="d d1" style="top: 8%; left: 3%; width: 168px" viewBox="0 0 160 60" fill="none">
		<path
			d="M4 48c22-30 44 12 66-10s40-24 62-6"
			stroke="currentColor"
			stroke-width="1.4"
			stroke-linecap="round"
			stroke-dasharray="4 7"
		/>
	</svg>
	<svg class="d d2" style="top: 32%; right: 4%; width: 150px" viewBox="0 0 120 120" fill="none">
		<circle cx="60" cy="60" r="38" stroke="currentColor" stroke-width="1.4" />
		<circle
			cx="60"
			cy="60"
			r="26"
			stroke="currentColor"
			stroke-width="1.2"
			stroke-dasharray="3 6"
		/>
		<path
			d="m78 42-10 28-28 10 10-28Z"
			stroke="currentColor"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
	</svg>
	<svg class="d d3" style="bottom: 14%; left: 6%; width: 120px" viewBox="0 0 100 100" fill="none">
		<path
			d="M12 82 40 22l18 40 10-18 20 38"
			stroke="currentColor"
			stroke-width="1.4"
			stroke-linejoin="round"
		/>
	</svg>
	<svg class="d d1" style="bottom: 6%; right: 8%; width: 110px" viewBox="0 0 90 90" fill="none">
		<path
			d="M8 74c14-26 32-26 40-8s24 18 34-10"
			stroke="currentColor"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
		<path
			d="M66 14v8M74 18h8M20 20l6 6M14 32h8"
			stroke="currentColor"
			stroke-width="1.4"
			stroke-linecap="round"
		/>
	</svg>
</div>

<style>
	.doodle {
		position: fixed;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		overflow: hidden;
		color: var(--acc);
	}

	.doodle svg {
		position: absolute;
		opacity: 0.14;
	}

	.doodle .d2 {
		color: var(--acc2);
		opacity: 0.13;
	}

	.doodle .d3 {
		color: var(--t3);
		opacity: 0.1;
	}

	@media (max-width: 760px) {
		.doodle svg {
			opacity: 0.09;
		}
		.doodle .d3 {
			display: none;
		}
	}
</style>
