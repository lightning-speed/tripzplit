<script lang="ts">
	import Skeleton from './Skeleton.svelte';

	let { kind = 'dashboard' }: { kind?: 'dashboard' | 'trip' | 'list' | 'form' } = $props();
</script>

<div class="page-skel" aria-busy="true" aria-live="polite">
	<p class="sr-only">Loading page…</p>

	{#if kind === 'dashboard'}
		<div class="wrap page">
			<div class="skel-head">
				<div>
					<Skeleton width="220px" height="2.2rem" radius="12px" />
					<div style="margin-top:10px"><Skeleton width="180px" height="0.95rem" /></div>
				</div>
				<div class="skel-actions">
					<Skeleton width="110px" height="42px" radius="999px" />
					<Skeleton width="110px" height="42px" radius="999px" />
				</div>
			</div>
			<div class="skel-grid">
				{#each [0, 1, 2] as i (i)}
					<div class="skel-card">
						<Skeleton width="100%" height="100px" radius="0" />
						<div class="skel-card-body">
							<Skeleton width="70%" height="1.2rem" />
							<Skeleton width="55%" height="0.85rem" />
							<Skeleton width="45%" height="0.8rem" />
							<div class="skel-foot">
								<Skeleton width="80px" height="0.8rem" />
								<Skeleton width="90px" height="0.8rem" />
							</div>
						</div>
					</div>
				{/each}
			</div>
		</div>
	{:else if kind === 'trip'}
		<div class="wrap page">
			<div class="skel-head">
				<div>
					<Skeleton width="260px" height="2rem" radius="12px" />
					<div style="margin-top:10px"><Skeleton width="320px" height="0.95rem" /></div>
				</div>
				<div class="skel-actions">
					<Skeleton width="120px" height="42px" radius="999px" />
					<Skeleton width="90px" height="42px" radius="999px" />
				</div>
			</div>
			<div class="skel-summary">
				{#each [0, 1, 2, 3] as i (i)}
					<div class="skel-summary-item">
						<Skeleton width="72px" height="0.75rem" />
						<Skeleton width="110px" height="1.4rem" />
					</div>
				{/each}
			</div>
			<div class="skel-two">
				<div class="skel-panel">
					<Skeleton width="140px" height="1.1rem" />
					<div style="margin-top:14px; display:grid; gap:12px;">
						{#each [0, 1, 2] as i (i)}
							<div class="skel-row">
								<Skeleton width="36px" height="36px" radius="999px" />
								<div style="flex:1; display:grid; gap:6px;">
									<Skeleton width="60%" height="0.9rem" />
									<Skeleton width="38%" height="0.75rem" />
								</div>
								<Skeleton width="72px" height="0.95rem" />
							</div>
						{/each}
					</div>
				</div>
				<div class="skel-panel">
					<Skeleton width="120px" height="1.1rem" />
					<div style="margin-top:14px; display:grid; gap:10px;">
						{#each [0, 1, 2, 3] as i (i)}
							<Skeleton width="{100 - i * 12}%" height="0.85rem" />
						{/each}
					</div>
				</div>
			</div>
		</div>
	{:else if kind === 'list'}
		<div class="wrap page">
			<div class="skel-head">
				<div>
					<Skeleton width="200px" height="2rem" radius="12px" />
					<div style="margin-top:10px"><Skeleton width="260px" height="0.9rem" /></div>
				</div>
				<Skeleton width="120px" height="42px" radius="999px" />
			</div>
			<div class="skel-panel">
				{#each [0, 1, 2, 3, 4] as i (i)}
					<div class="skel-row" style="padding: 10px 0;">
						<Skeleton width="40px" height="40px" radius="12px" />
						<div style="flex:1; display:grid; gap:6px;">
							<Skeleton width="{70 - i * 6}%" height="0.95rem" />
							<Skeleton width="40%" height="0.75rem" />
						</div>
						<Skeleton width="80px" height="0.9rem" />
					</div>
				{/each}
			</div>
		</div>
	{:else}
		<div class="wrap page">
			<div class="skel-head">
				<div>
					<Skeleton width="220px" height="2rem" radius="12px" />
					<div style="margin-top:10px"><Skeleton width="300px" height="0.9rem" /></div>
				</div>
			</div>
			<div class="skel-panel" style="max-width: 720px;">
				{#each [0, 1, 2, 3] as i (i)}
					<div style="display:grid; gap:8px; margin-bottom: 18px;">
						<Skeleton width="100px" height="0.8rem" />
						<Skeleton width="100%" height="46px" radius="14px" />
					</div>
				{/each}
				<Skeleton width="140px" height="44px" radius="999px" />
			</div>
		</div>
	{/if}
</div>

<style>
	.page-skel {
		padding-block: 8px 24px;
	}
	.skel-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 16px;
		margin-bottom: 24px;
		flex-wrap: wrap;
	}
	.skel-actions {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
	}
	.skel-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 18px;
	}
	.skel-card {
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surf);
		overflow: hidden;
	}
	.skel-card-body {
		padding: 16px;
		display: grid;
		gap: 10px;
	}
	.skel-foot {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		margin-top: 8px;
		padding-top: 12px;
		border-top: 1px solid var(--line);
	}
	.skel-summary {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 12px;
		margin-bottom: 20px;
	}
	.skel-summary-item {
		padding: 16px;
		border: 1px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--surf);
		display: grid;
		gap: 10px;
	}
	.skel-two {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		gap: 18px;
		align-items: start;
	}
	.skel-panel {
		padding: 20px;
		border: 1px solid var(--line);
		border-radius: var(--radius);
		background: var(--surf);
	}
	.skel-row {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	@media (max-width: 900px) {
		.skel-grid,
		.skel-two {
			grid-template-columns: 1fr;
		}
		.skel-summary {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 640px) {
		.skel-summary {
			grid-template-columns: 1fr 1fr;
		}
		.skel-actions {
			width: 100%;
		}
	}
</style>
