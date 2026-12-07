<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { ineligibilityReason, isEligible } from '#lib/domain/eligibility';
	import { formatMinor, minorToInput, parseAmountToMinor, splitEqual } from '#lib/domain/money';
	import {
		CATEGORIES,
		CATEGORY_EMOJI,
		CATEGORY_LABELS,
		type Category,
		type Expense,
		type Member,
		type SplitType,
		type Trip
	} from '#lib/domain/types';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';

	let {
		trip,
		members,
		currentMemberId,
		expense = null,
		today,
		action,
		seed,
		values = {},
		fields = {},
		submitLabel = 'Save expense',
		cancelHref
	}: {
		trip: Trip;
		members: Member[];
		currentMemberId: string;
		expense?: Expense | null;
		today: string;
		action: string;
		seed: string;
		values?: Record<string, unknown>;
		fields?: Record<string, string>;
		submitLabel?: string;
		cancelHref: string;
	} = $props();

	const currency = $derived(trip.baseCurrency);
	const isAdmin = $derived(
		members.find((member) => member.id === currentMemberId)?.role === 'admin'
	);

	function str(key: string, fallback: string): string {
		const value = values[key];
		return typeof value === 'string' ? value : fallback;
	}

	function initialParticipants(): string[] {
		const raw = values.participantIds;
		if (Array.isArray(raw)) return raw.filter((id): id is string => typeof id === 'string');
		if (expense) return expense.shares.map((share) => share.memberId);
		return members
			.filter((member) => member.leftAt === null && isEligible(member, today, trip.timezone))
			.map((member) => member.id);
	}

	function initialExact(): Record<string, string> {
		const raw = values.exactShares;
		if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
			return raw as Record<string, string>;
		}
		if (expense?.splitType === 'exact') {
			return Object.fromEntries(
				expense.shares.map((share) => [share.memberId, minorToInput(share.amount, currency)])
			);
		}
		return {};
	}

	let title = $state(untrack(() => str('title', expense?.title ?? '')));
	let amount = $state(
		untrack(() => str('amount', expense ? minorToInput(expense.amount, currency) : ''))
	);
	let category = $state<Category>(
		untrack(() => (str('category', expense?.category ?? 'other') || 'other') as Category)
	);
	let expenseDate = $state(untrack(() => str('expenseDate', expense?.expenseDate ?? today)));
	let payerId = $state(untrack(() => str('payerId', expense?.payerId ?? currentMemberId)));
	let splitType = $state<SplitType>(
		untrack(() => str('splitType', expense?.splitType ?? 'equal')) as SplitType
	);
	let notes = $state(untrack(() => str('notes', expense?.notes ?? '')));
	let participantIds = $state<string[]>(untrack(() => initialParticipants()));
	let exact = $state<Record<string, string>>(untrack(() => initialExact()));
	let busy = $state(false);
	let attempted = $state(false);

	const eligibility = $derived(
		members.map((member) => ({
			member,
			eligible: isEligible(member, expenseDate, trip.timezone),
			reason: ineligibilityReason(member, expenseDate, trip.timezone)
		}))
	);

	const selected = $derived(
		eligibility.filter((entry) => participantIds.includes(entry.member.id))
	);

	const overridden = $derived(
		selected.filter((entry) => !entry.eligible).map((entry) => entry.member.displayName)
	);

	const amountMinor = $derived.by(() => {
		try {
			const value = parseAmountToMinor(amount, currency);
			return value > 0 ? value : null;
		} catch {
			return null;
		}
	});

	const equalShares = $derived.by(() => {
		if (amountMinor === null || participantIds.length === 0) return new Map<string, number>();
		const split = splitEqual(amountMinor, participantIds, seed);
		return new Map(Object.entries(split));
	});

	const exactTotal = $derived.by(() => {
		if (Object.keys(exact).length === 0) return null;
		let total = 0;
		for (const id of participantIds) {
			const raw = exact[id] ?? '';
			try {
				total += parseAmountToMinor(raw, currency);
			} catch {
				return null;
			}
		}
		return total;
	});

	const remaining = $derived(
		amountMinor !== null && exactTotal !== null ? amountMinor - exactTotal : null
	);

	function toggleParticipant(id: string, checked: boolean) {
		if (checked) {
			participantIds = [...participantIds, id];
			if (splitType === 'exact' && exact[id] === undefined) exact[id] = '';
		} else {
			participantIds = participantIds.filter((value) => value !== id);
		}
	}

	function changeDate(next: string) {
		expenseDate = next;
		if (!expense) {
			const eligibleNow = members
				.filter((member) => member.leftAt === null && isEligible(member, next, trip.timezone))
				.map((member) => member.id);
			participantIds = eligibleNow;
		}
	}

	function changeSplit(next: SplitType) {
		splitType = next;
		if (next === 'exact' && Object.keys(exact).length === 0 && amountMinor !== null) {
			const split = splitEqual(amountMinor, participantIds, seed);
			exact = Object.fromEntries(
				participantIds.map((id) => [id, minorToInput(split[id] ?? 0, currency)])
			);
		}
	}

	const canSubmit = $derived(
		participantIds.length > 0 && amountMinor !== null && (splitType === 'equal' || remaining === 0)
	);
</script>

<form
	method="POST"
	{action}
	class="stack"
	use:enhance={() => {
		busy = true;
		attempted = true;
		return async ({ update }) => {
			await update({ reset: false });
			busy = false;
		};
	}}
>
	{#if expense}
		<input type="hidden" name="id" value={expense.id} />
		<input type="hidden" name="version" value={expense.version} />
	{:else}
		<input type="hidden" name="clientRequestId" value={seed} />
	{/if}

	<div class="form-grid">
		<div class="field full">
			<label for="expense-title">What was it for?</label>
			<input
				class="input"
				class:error={fields.title}
				id="expense-title"
				name="title"
				required
				maxlength="100"
				placeholder="Dinner at Handi"
				bind:value={title}
			/>
			{#if fields.title}<p class="error-text">{fields.title}</p>{/if}
		</div>

		<div class="field">
			<label for="expense-amount">Amount ({currency})</label>
			<input
				class="input"
				class:error={fields.amount}
				id="expense-amount"
				name="amount"
				inputmode="decimal"
				required
				maxlength="24"
				placeholder="2400"
				bind:value={amount}
			/>
			{#if fields.amount}<p class="error-text">{fields.amount}</p>{/if}
		</div>

		<div class="field">
			<label for="expense-date">Date</label>
			<input
				class="input"
				class:error={fields.expenseDate}
				id="expense-date"
				name="expenseDate"
				type="date"
				required
				value={expenseDate}
				onchange={(event) => changeDate(event.currentTarget.value)}
			/>
			{#if fields.expenseDate}<p class="error-text">{fields.expenseDate}</p>{/if}
		</div>

		<div class="field">
			<label for="expense-category">Category</label>
			<select
				class="select"
				class:error={fields.category}
				id="expense-category"
				name="category"
				bind:value={category}
			>
				{#each CATEGORIES as value (value)}
					<option {value}>{CATEGORY_EMOJI[value]} {CATEGORY_LABELS[value]}</option>
				{/each}
			</select>
			{#if fields.category}<p class="error-text">{fields.category}</p>{/if}
		</div>

		<div class="field">
			<label for="expense-payer">Paid by</label>
			<select class="select" id="expense-payer" name="payerId" bind:value={payerId}>
				{#each members as member (member.id)}
					<option value={member.id}>
						{member.displayName}{member.leftAt ? ' (left)' : ''}
					</option>
				{/each}
			</select>
		</div>
	</div>

	<fieldset class="split-field">
		<legend class="label">Split</legend>
		<div class="segmented">
			<label class:active={splitType === 'equal'}>
				<input
					type="radio"
					name="splitType"
					value="equal"
					checked={splitType === 'equal'}
					onchange={() => changeSplit('equal')}
				/>
				Equal
			</label>
			<label class:active={splitType === 'exact'}>
				<input
					type="radio"
					name="splitType"
					value="exact"
					checked={splitType === 'exact'}
					onchange={() => changeSplit('exact')}
				/>
				Exact
			</label>
		</div>
	</fieldset>

	<fieldset class="people-field">
		<legend class="label">Shared with</legend>
		{#if fields.participantIds}<p class="error-text">{fields.participantIds}</p>{/if}
		<ul class="people-list">
			{#each eligibility as entry (entry.member.id)}
				{@const checked = participantIds.includes(entry.member.id)}
				{@const share = equalShares.get(entry.member.id)}
				<li class="person" class:disabled={!entry.eligible && !isAdmin}>
					<label class="person-check">
						<input
							type="checkbox"
							name="participantIds"
							value={entry.member.id}
							{checked}
							disabled={!entry.eligible && !isAdmin}
							onchange={(event) => toggleParticipant(entry.member.id, event.currentTarget.checked)}
						/>
						<Avatar member={entry.member} size="sm" />
						<span class="person-name">
							<strong>{entry.member.displayName}</strong>
							{#if !entry.eligible}
								<span class="not-here">{entry.reason ?? 'Not on this date'}</span>
							{:else if share !== undefined && splitType === 'equal'}
								<span class="share">{formatMinor(share, currency)}</span>
							{/if}
						</span>
					</label>
					{#if splitType === 'exact' && checked}
						<input
							class="input exact-input"
							name={`share_${entry.member.id}`}
							inputmode="decimal"
							placeholder="0"
							aria-label={`${entry.member.displayName}'s exact share`}
							bind:value={exact[entry.member.id]}
						/>
					{/if}
				</li>
			{/each}
		</ul>

		{#if overridden.length > 0}
			<p class="override-note">
				<Icon name="info" size={14} />
				Saving will record an admin override for {overridden.join(', ')}.
			</p>
		{/if}
		{#if fields.exactShares}<p class="error-text">{fields.exactShares}</p>{/if}
	</fieldset>

	<div class="field">
		<label for="expense-notes">Note <span class="muted">(optional)</span></label>
		<textarea
			class="textarea"
			id="expense-notes"
			name="notes"
			maxlength="500"
			placeholder="Anything the group should remember"
			bind:value={notes}></textarea>
	</div>

	<div class="totals-bar" aria-live="polite">
		{#if amountMinor === null}
			<span class="muted">Enter an amount to see the split.</span>
		{:else if splitType === 'equal'}
			<span>
				<strong>{formatMinor(amountMinor, currency)}</strong> split between
				{participantIds.length}
				{participantIds.length === 1 ? 'person' : 'people'}.
			</span>
		{:else if remaining === null}
			<span class="muted">Enter every exact share.</span>
		{:else if remaining === 0}
			<span class="good">Shares add up exactly.</span>
		{:else if remaining > 0}
			<span class="bad">{formatMinor(remaining, currency)} left to assign.</span>
		{:else}
			<span class="bad">{formatMinor(-remaining, currency)} over the total.</span>
		{/if}
		{#if !canSubmit && attempted}
			<span class="hint">Check the amount, people and shares before saving.</span>
		{/if}
	</div>

	{#if fields._form}<p class="error-text">{fields._form}</p>{/if}

	<div class="row" style="justify-content: flex-end">
		<a class="btn ghost" href={cancelHref}>Cancel</a>
		<button class="btn" type="submit" disabled={busy || !canSubmit}>
			{busy ? 'Saving…' : submitLabel}
		</button>
	</div>
</form>

<style>
	.split-field,
	.people-field {
		border: 0;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 9px;
	}

	.segmented {
		display: inline-flex;
		gap: 3px;
		padding: 3px;
		border-radius: 12px;
		background: var(--chip);
		width: fit-content;
	}

	.segmented label {
		padding: 7px 16px;
		border-radius: 9px;
		font-size: 0.84rem;
		font-weight: 600;
		color: var(--t3);
		cursor: pointer;
	}

	.segmented label.active {
		background: var(--surf);
		color: var(--t1);
		box-shadow: 0 1px 4px color-mix(in srgb, var(--t1) 14%, transparent);
	}

	.segmented input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}

	.people-list {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		border: 1px solid var(--line);
		border-radius: 14px;
		overflow: hidden;
	}

	.person {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 9px 12px;
		border-bottom: 1px solid var(--line);
		background: var(--surf);
	}

	.person:last-child {
		border-bottom: 0;
	}

	.person.disabled {
		opacity: 0.55;
	}

	.person-check {
		display: flex;
		align-items: center;
		gap: 10px;
		flex: 1;
		min-width: 0;
		cursor: pointer;
	}

	.person-check input {
		width: 18px;
		height: 18px;
		accent-color: var(--acc);
		flex: 0 0 auto;
	}

	.person-name {
		display: flex;
		align-items: baseline;
		gap: 8px;
		flex-wrap: wrap;
		min-width: 0;
	}

	.person-name strong {
		font-size: 0.9rem;
		color: var(--t1);
	}

	.share {
		font-size: 0.78rem;
		color: var(--t3);
		font-variant-numeric: tabular-nums;
	}

	.not-here {
		font-size: 0.7rem;
		color: var(--warn);
	}

	.exact-input {
		width: 110px;
		padding: 7px 9px;
		font-size: 0.86rem;
		flex: 0 0 auto;
	}

	.override-note {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 0.78rem;
		color: var(--warn);
	}

	.totals-bar {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
		padding: 12px 14px;
		border-radius: 13px;
		background: var(--chip);
		font-size: 0.86rem;
		color: var(--t2);
	}

	.totals-bar .good {
		color: var(--good);
		font-weight: 700;
	}

	.totals-bar .bad {
		color: var(--bad);
		font-weight: 700;
	}

	@media (max-width: 560px) {
		.exact-input {
			width: 92px;
		}
	}
</style>
