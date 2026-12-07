<script lang="ts">
	import { formatMinor } from '#lib/domain/money';
	import Avatar from '#lib/ui/Avatar.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Money from '#lib/ui/Money.svelte';
	import Qr from '#lib/ui/Qr.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const w = $derived(data.workspace);
	const currency = $derived(w.trip.baseCurrency);
	const me = $derived(w.member);
	const names = $derived(new Map(w.members.map((member) => [member.id, member.displayName])));
	const name = (id: string) => names.get(id) ?? 'Someone';
	const transfers = $derived(w.analysis.settlement.transfers);
	const isClosed = $derived(w.trip.status === 'closed');

	const youPay = $derived(transfers.filter((t) => t.from === me.id));
	const youReceive = $derived(transfers.filter((t) => t.to === me.id));
	const otherSettlements = $derived(transfers.filter((t) => t.from !== me.id && t.to !== me.id));
</script>

<svelte:head>
	<title>Settlements · {w.trip.name} · tripzplit</title>
</svelte:head>

<section class="wrap page settlements-page">
	<header class="page-head">
		<div>
			<h1>Settlements</h1>
			<p>View people you have to pay, people paying you, and mark your payments as settled.</p>
		</div>
		<div class="row">
			{#if isClosed}
				<span class="pill bad">Trip Ended (Closed)</span>
			{:else if w.isAdmin}
				<form method="POST" action="?/closeTrip">
					<input type="hidden" name="version" value={w.trip.version} />
					<button
						type="submit"
						class="btn danger"
						onclick={(e) => {
							if (
								!confirm(
									'Are you sure you want to end this trip? This will lock all expenses and save the final settlement.'
								)
							) {
								e.preventDefault();
							}
						}}
					>
						<Icon name="clock" size={16} /> End Trip
					</button>
				</form>
			{/if}
		</div>
	</header>

	{#if form?.message}
		<div class="alert" role="alert" style="margin-bottom: 16px">
			<Icon name="alert" size={17} /><span>{form.message}</span>
		</div>
	{/if}

	<section class="card pay-card">
		<div class="card-heading">
			<h2>People You Have to Pay</h2>
			<span class="pill {youPay.length > 0 ? 'bad' : 'good'}">
				{youPay.length}
				{youPay.length === 1 ? 'payment' : 'payments'}
			</span>
		</div>

		{#if youPay.length === 0}
			<div class="empty-box">
				<Icon name="check" size={22} />
				<p>You don't owe anyone on this trip! 🎉</p>
			</div>
		{:else}
			<ul class="settle-list">
				{#each youPay as transfer (transfer.to)}
					{@const payeeName = name(transfer.to)}
					{@const formattedAmt = formatMinor(transfer.amount, currency)}
					{@const key = `${transfer.from}:${transfer.to}`}
					{@const link = data.upiLinks[key]}
					{@const qr = data.qrCodes[key]}
					<li class="settle-row">
						<div class="person-info">
							<Avatar name={payeeName} size="lg" />
							<div>
								<h3>{payeeName}</h3>
								<p class="muted small">You owe {formattedAmt}</p>
							</div>
						</div>

						<div class="action-side">
							<Money amount={transfer.amount} {currency} />

							<div class="btn-group">
								{#if link}
									<a class="btn ghost sm" href={link}>Pay by UPI</a>
									{#if qr}
										<details class="qr-details">
											<summary>QR</summary>
											<div class="qr-pop">
												<Qr svg={qr} label={`UPI QR code for ${payeeName}`} />
											</div>
										</details>
									{/if}
								{/if}

								{#if !isClosed}
									<form method="POST" action="?/settlePayment">
										<input type="hidden" name="payeeId" value={transfer.to} />
										<input type="hidden" name="amountMinor" value={transfer.amount} />
										<button
											type="submit"
											class="btn sm"
											onclick={(e) => {
												if (
													!confirm(
														`Are you sure you want to mark your payment of ${formattedAmt} to ${payeeName} as paid?`
													)
												) {
													e.preventDefault();
												}
											}}
										>
											Mark as Paid
										</button>
									</form>
								{/if}
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="card receive-card">
		<div class="card-heading">
			<h2>People You'll Be Receiving From</h2>
			<span class="pill {youReceive.length > 0 ? 'good' : 'acc'}">
				{youReceive.length}
				{youReceive.length === 1 ? 'person' : 'people'}
			</span>
		</div>

		{#if youReceive.length === 0}
			<div class="empty-box">
				<p class="muted">No one owes you money right now.</p>
			</div>
		{:else}
			<ul class="settle-list">
				{#each youReceive as transfer (transfer.from)}
					{@const payerName = name(transfer.from)}
					{@const formattedAmt = formatMinor(transfer.amount, currency)}
					<li class="settle-row">
						<div class="person-info">
							<Avatar name={payerName} size="lg" />
							<div>
								<h3>{payerName}</h3>
								<p class="muted small">Owes you {formattedAmt}</p>
							</div>
						</div>

						<div class="action-side">
							<Money amount={transfer.amount} {currency} />
							<span class="pill acc">Awaiting Payment</span>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	{#if otherSettlements.length > 0}
		<section class="card other-card">
			<div class="card-heading">
				<h2>Other Group Settlements</h2>
				<span class="pill">{otherSettlements.length}</span>
			</div>
			<ul class="simple-list">
				{#each otherSettlements as transfer (transfer.from + transfer.to)}
					<li class="simple-row">
						<span class="names">
							<strong>{name(transfer.from)}</strong> owes <strong>{name(transfer.to)}</strong>
						</span>
						<Money amount={transfer.amount} {currency} />
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</section>

<style>
	.settlements-page {
		max-width: 820px;
		display: grid;
		gap: 16px;
	}

	.card-heading {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-bottom: 12px;
	}

	.card-heading h2 {
		font-size: 1.1rem;
	}

	.empty-box {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 16px;
		border-radius: 12px;
		background: var(--chip);
		color: var(--t2);
		font-size: 0.92rem;
		font-weight: 600;
	}

	.settle-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 14px;
	}

	.settle-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
		padding-bottom: 14px;
		border-bottom: 1px solid var(--line);
	}

	.settle-row:last-child {
		border-bottom: 0;
		padding-bottom: 0;
	}

	.person-info {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.person-info h3 {
		font-size: 1.05rem;
	}

	.action-side {
		display: flex;
		align-items: center;
		gap: 12px;
		flex-wrap: wrap;
	}

	.action-side :global(.money) {
		font-size: 1.1rem;
	}

	.btn-group {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.qr-details summary {
		cursor: pointer;
		font-size: 0.78rem;
		font-weight: 600;
		color: var(--acc-t);
		padding: 6px;
	}

	.qr-pop {
		position: absolute;
		z-index: 20;
		margin-top: 6px;
		padding: 6px;
		border-radius: 16px;
		background: var(--surf);
		border: 1px solid var(--line);
		box-shadow: var(--shadow);
	}

	.simple-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}

	.simple-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 10px 12px;
		border-radius: 12px;
		background: var(--chip);
		font-size: 0.88rem;
	}

	.names strong {
		color: var(--t1);
	}

	@media (max-width: 620px) {
		.settle-row {
			flex-direction: column;
			align-items: flex-start;
		}
		.action-side {
			width: 100%;
			justify-content: space-between;
		}
	}
</style>
