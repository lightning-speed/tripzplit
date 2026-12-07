<script lang="ts">
	import { untrack } from 'svelte';
	import { formatDuration, formatLocalDateTime } from '#lib/domain/dates';
	import { canMoveStop, sortStops, stopDurationMinutes } from '#lib/domain/route';
	import { TRAVEL_MODES, TRAVEL_MODE_LABELS, type Stop, type TravelMode } from '#lib/domain/types';
	import Icon from '#lib/ui/Icon.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const w = $derived(data.workspace);
	const ordered = $derived(sortStops(w.stops));
	const closed = $derived(w.trip.status === 'closed');
	const canEdit = $derived(!closed);
	const modeIcon: Record<TravelMode, string> = {
		car: 'car',
		bus: 'car',
		train: 'route',
		flight: 'share',
		bike: 'compass',
		walk: 'pin'
	};
	const optionAfter = $derived(ordered.slice(0, -1));
	const addOpen = $state(untrack(() => ordered.length <= 2));

	function timeLabel(stop: Stop): string {
		const bits: string[] = [];
		if (stop.arriveAt) bits.push(`Arrive ${formatLocalDateTime(stop.arriveAt)}`);
		if (stop.departAt) bits.push(`Leave ${formatLocalDateTime(stop.departAt)}`);
		const stay = stopDurationMinutes(stop);
		if (stay !== null && stay > 0) bits.push(formatDuration(stay));
		return bits.join(' · ');
	}
</script>

<svelte:head>
	<title>Route · {w.trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page route-page">
	<header class="page-head">
		<div>
			<a class="back" href={`/app/${w.trip.id}/settings`}>
				<Icon name="back" size={15} /> Settings
			</a>
			<h1>Route</h1>
			<p>{ordered.length} stops from {w.trip.origin} to {w.trip.destination}.</p>
		</div>
		{#if canEdit}
			<a class="btn" href="#add-stop"><Icon name="plus" size={17} /> Add stop</a>
		{/if}
	</header>

	{#if form?.message}
		<div class="alert" role="alert" style="margin-bottom: 16px">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	{#if w.warnings.length > 0}
		<div class="alert warn" role="status" style="margin-bottom: 16px">
			<Icon name="alert" size={17} />
			<span>{w.warnings.map((warning) => warning.message).join(' ')}</span>
		</div>
	{/if}

	<ol class="timeline">
		{#each ordered as stop, index (stop.id)}
			{@const first = index === 0}
			{@const last = index === ordered.length - 1}
			<li class="stop">
				<div class="marker" aria-hidden="true">
					<span>{index + 1}</span>
				</div>
				<div class="stop-body">
					<div class="stop-head">
						<div>
							<h2>{stop.name}</h2>
							<p class="stop-meta">
								{#if timeLabel(stop)}{timeLabel(stop)}{:else}No times set{/if}
								{#if first}<span class="tag">Origin</span>{/if}
								{#if last}<span class="tag">Destination</span>{/if}
							</p>
						</div>
						{#if canEdit}
							<div class="stop-actions">
								<form method="POST" action="?/move">
									<input type="hidden" name="id" value={stop.id} />
									<input type="hidden" name="version" value={stop.version} />
									<input type="hidden" name="direction" value="up" />
									<button
										class="icon-btn"
										type="submit"
										disabled={!canMoveStop(ordered, stop.id, 'up')}
										aria-label={`Move ${stop.name} earlier`}
										title="Move earlier"
									>
										<Icon name="arrow-up" size={15} />
									</button>
								</form>
								<form method="POST" action="?/move">
									<input type="hidden" name="id" value={stop.id} />
									<input type="hidden" name="version" value={stop.version} />
									<input type="hidden" name="direction" value="down" />
									<button
										class="icon-btn"
										type="submit"
										disabled={!canMoveStop(ordered, stop.id, 'down')}
										aria-label={`Move ${stop.name} later`}
										title="Move later"
									>
										<Icon name="arrow-down" size={15} />
									</button>
								</form>
							</div>
						{/if}
					</div>

					{#if stop.notes}
						<p class="stop-notes">{stop.notes}</p>
					{/if}

					{#if !last && stop.modeToNext}
						<p class="leg">
							<Icon name={modeIcon[stop.modeToNext]} size={14} />
							{TRAVEL_MODE_LABELS[stop.modeToNext]} to {ordered[index + 1].name}
						</p>
					{/if}

					{#if canEdit}
						<details class="edit-stop">
							<summary>Edit</summary>
							<form method="POST" action="?/update" class="stack-sm">
								<input type="hidden" name="id" value={stop.id} />
								<input type="hidden" name="version" value={stop.version} />
								<div class="form-grid">
									<div class="field">
										<label for={`name-${stop.id}`}>Name</label>
										<input
											class="input"
											id={`name-${stop.id}`}
											name="name"
											required
											maxlength="80"
											value={stop.name}
										/>
									</div>
									<div class="field">
										<label for={`stay-${stop.id}`}>Stay (minutes)</label>
										<input
											class="input"
											id={`stay-${stop.id}`}
											name="stayMinutes"
											type="number"
											min="0"
											max="525600"
											value={stop.stayMinutes ?? ''}
										/>
									</div>
									<div class="field">
										<label for={`arrive-${stop.id}`}>Arrive</label>
										<input
											class="input"
											id={`arrive-${stop.id}`}
											name="arriveAt"
											type="datetime-local"
											value={stop.arriveAt ?? ''}
										/>
									</div>
									<div class="field">
										<label for={`depart-${stop.id}`}>Depart</label>
										<input
											class="input"
											id={`depart-${stop.id}`}
											name="departAt"
											type="datetime-local"
											value={stop.departAt ?? ''}
										/>
									</div>
									{#if !last}
										<div class="field">
											<label for={`mode-${stop.id}`}>Mode to next</label>
											<select class="select" id={`mode-${stop.id}`} name="modeToNext">
												<option value="" selected={!stop.modeToNext}>Not set</option>
												{#each TRAVEL_MODES as mode (mode)}
													<option value={mode} selected={stop.modeToNext === mode}>
														{TRAVEL_MODE_LABELS[mode]}
													</option>
												{/each}
											</select>
										</div>
									{/if}
									<div class="field full">
										<label for={`notes-${stop.id}`}>Notes</label>
										<textarea class="textarea" id={`notes-${stop.id}`} name="notes" maxlength="500"
											>{stop.notes ?? ''}</textarea
										>
									</div>
								</div>
								{#if !last}
									<input type="hidden" name="modeToNext" value="" />
								{/if}
								<div class="row" style="justify-content: space-between">
									{#if w.isAdmin && !first && !last}
										<button
											class="link-btn danger-link"
											type="submit"
											formaction="?/remove"
											onclick={(event) => {
												if (!confirm(`Remove ${stop.name} from the route?`)) event.preventDefault();
											}}
										>
											Delete stop
										</button>
									{:else}
										<span></span>
									{/if}
									<button class="btn sm" type="submit">Save stop</button>
								</div>
							</form>
						</details>
					{/if}
				</div>
			</li>
		{/each}
	</ol>

	{#if canEdit}
		<details class="card add-card" id="add-stop" open={addOpen}>
			<summary><Icon name="plus" size={16} /> Add a stop</summary>
			<form method="POST" action="?/add" class="stack-sm" style="margin-top: 14px">
				<div class="form-grid">
					<div class="field">
						<label for="stop-name">Name</label>
						<input
							class="input"
							id="stop-name"
							name="name"
							required
							maxlength="80"
							placeholder="Pushkar"
						/>
					</div>
					<div class="field">
						<label for="afterStopId">Insert after</label>
						<select class="select" id="afterStopId" name="afterStopId">
							{#each optionAfter as stop (stop.id)}
								<option value={stop.id}>{stop.name}</option>
							{/each}
						</select>
					</div>
					<div class="field">
						<label for="add-arrive">Arrive</label>
						<input class="input" id="add-arrive" name="arriveAt" type="datetime-local" />
					</div>
					<div class="field">
						<label for="add-depart">Depart</label>
						<input class="input" id="add-depart" name="departAt" type="datetime-local" />
					</div>
					<div class="field">
						<label for="add-stay">Stay (minutes)</label>
						<input
							class="input"
							id="add-stay"
							name="stayMinutes"
							type="number"
							min="0"
							max="525600"
						/>
					</div>
					<div class="field">
						<label for="add-mode">Mode to next</label>
						<select class="select" id="add-mode" name="modeToNext">
							<option value="">Not set</option>
							{#each TRAVEL_MODES as mode (mode)}
								<option value={mode}>{TRAVEL_MODE_LABELS[mode]}</option>
							{/each}
						</select>
					</div>
					<div class="field full">
						<label for="add-notes">Notes</label>
						<textarea
							class="textarea"
							id="add-notes"
							name="notes"
							maxlength="500"
							placeholder="What is this stop for?"></textarea>
					</div>
				</div>
				<div class="row" style="justify-content: flex-end">
					<button class="btn" type="submit"><Icon name="plus" size={16} /> Add stop</button>
				</div>
			</form>
		</details>
	{/if}

	{#if closed}
		<p class="small muted" style="margin-top: 18px">
			The route is read-only while the trip is closed. Reopen it in
			<a href={`/app/${w.trip.id}/settings`}>settings</a> to make changes.
		</p>
	{/if}
</section>

<style>
	.route-page {
		max-width: 860px;
	}

	.back {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--t3);
		font-size: 0.82rem;
		font-weight: 600;
		text-decoration: none;
		margin-bottom: 8px;
	}

	.back:hover {
		color: var(--acc-t);
	}

	.timeline {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0;
	}

	.stop {
		display: grid;
		grid-template-columns: 38px 1fr;
		gap: 12px;
		position: relative;
		padding-bottom: 18px;
	}

	.stop:not(:last-child)::before {
		content: '';
		position: absolute;
		left: 18px;
		top: 38px;
		bottom: 0;
		width: 1px;
		background: var(--line);
	}

	.marker {
		display: grid;
		place-items: start center;
	}

	.marker span {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: var(--surf);
		border: 1px solid var(--line);
		color: var(--t2);
		font-size: 0.82rem;
		font-weight: 700;
		z-index: 1;
	}

	.stop:first-child .marker span,
	.stop:last-child .marker span {
		background: var(--tint);
		border-color: transparent;
		color: var(--acc-t);
	}

	.stop-body {
		display: grid;
		gap: 8px;
		padding: 0 0 14px;
		border-bottom: 1px dashed var(--line);
		min-width: 0;
	}

	.stop:last-child .stop-body {
		border-bottom: 0;
	}

	.stop-head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}

	.stop-head h2 {
		font-size: 1.12rem;
	}

	.stop-meta {
		color: var(--t3);
		font-size: 0.8rem;
		margin-top: 3px;
		display: flex;
		flex-wrap: wrap;
		gap: 4px 8px;
		align-items: center;
	}

	.tag {
		font-size: 0.68rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--acc2-t);
	}

	.stop-actions {
		display: flex;
		gap: 4px;
		flex: 0 0 auto;
	}

	.icon-btn {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border: 1px solid var(--line);
		border-radius: 9px;
		background: var(--surf);
		color: var(--t3);
		cursor: pointer;
	}

	.icon-btn:hover:not(:disabled) {
		background: var(--hov);
		color: var(--t1);
	}

	.icon-btn:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}

	.stop-notes {
		color: var(--t3);
		font-size: 0.86rem;
	}

	.leg {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 0.78rem;
		color: var(--t3);
	}

	.edit-stop {
		margin-top: 4px;
	}

	.edit-stop > summary {
		cursor: pointer;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--acc-t);
		width: fit-content;
	}

	.edit-stop[open] > summary {
		margin-bottom: 10px;
	}

	.danger-link {
		color: var(--bad);
		font-size: 0.8rem;
	}

	.add-card {
		margin-top: 18px;
	}

	.add-card > summary {
		cursor: pointer;
		display: flex;
		align-items: center;
		gap: 7px;
		font-weight: 700;
		color: var(--t1);
		font-size: 0.92rem;
	}

	.add-card[open] > summary {
		padding-bottom: 10px;
		border-bottom: 1px solid var(--line);
	}
</style>
