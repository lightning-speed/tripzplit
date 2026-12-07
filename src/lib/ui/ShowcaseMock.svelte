<script lang="ts">
	import Icon from '#lib/ui/Icon.svelte';

	let { panel }: { panel: number } = $props();

	const tabs = ['Route', 'Expenses', 'Balances', 'Activity'];
	const tabIndex = $derived(panel === 4 ? 2 : panel);
	const qrOrder = [...Array(36).keys()];
	const qrCells = new Set([
		0, 1, 2, 4, 5, 6, 8, 9, 12, 14, 15, 17, 18, 21, 22, 23, 24, 26, 29, 30, 31, 33, 34, 35
	]);

	const members = [
		{ initial: 'A', name: 'Aman', hue: 10, net: 4900, paid: '₹9,000', share: '₹4,100', bar: 100 },
		{ initial: 'R', name: 'Riya', hue: 140, net: -1700, paid: '₹3,000', share: '₹4,700', bar: 35 },
		{ initial: 'K', name: 'Karan', hue: 240, net: -2900, paid: '₹600', share: '₹3,500', bar: 59 },
		{ initial: 'N', name: 'Neha', hue: 320, net: -300, paid: '₹0', share: '₹300', bar: 6 }
	];
</script>

<div class="app-window" aria-hidden="true">
	<div class="window-bar">
		<span class="window-dots"><i></i><i></i><i></i></span>
		<span class="window-url">tripzplit.app/rajasthan</span>
		<span class="window-state" class:closed={panel === 4}>{panel === 4 ? 'Closed' : 'Live'}</span>
	</div>

	<div class="window-body">
		<aside class="rail">
			<span class="rail-mark"><Icon name="compass" size={15} /></span>
			<span class="rail-icon" class:active={panel === 0}><Icon name="route" size={14} /></span>
			<span class="rail-icon" class:active={panel === 1}><Icon name="wallet" size={14} /></span>
			<span class="rail-icon" class:active={panel === 2 || panel === 4}>
				<Icon name="chart" size={14} />
			</span>
			<span class="rail-icon" class:active={panel === 3}><Icon name="clock" size={14} /></span>
		</aside>

		<div class="canvas">
			<header class="app-head">
				<div class="trip-name">
					<strong>Rajasthan, slowly</strong>
					<span>Delhi → Udaipur · 12–17 Nov</span>
				</div>
				<div class="app-people">
					<span class="mini-av" style="--av-h: 10">A</span>
					<span class="mini-av" style="--av-h: 140">R</span>
					<span class="mini-av" style="--av-h: 240">K</span>
					<span class="mini-av" style="--av-h: 320">N</span>
				</div>
			</header>

			<div class="app-tabs">
				{#each tabs as tab, index (tab)}
					<span class:active={tabIndex === index}>{tab}</span>
				{/each}
			</div>

			<div class="panel">
				{#if panel === 0}
					<div class="panel-head"><strong>Route</strong><span>4 stops · 6 days</span></div>
					<ol class="stops">
						<li class="stop">
							<span class="stop-rail"><span class="dot"></span></span>
							<div class="stop-info"><strong>Delhi</strong><span>12 Nov · 08:10 · start</span></div>
						</li>
						<li class="leg"><Icon name="car" size={11} /> car · 4h 30m</li>
						<li class="stop">
							<span class="stop-rail"><span class="dot"></span></span>
							<div class="stop-info"><strong>Jaipur</strong><span>12 Nov · 13:40</span></div>
							<span class="stop-tag">2 nights</span>
						</li>
						<li class="leg"><Icon name="route" size={11} /> train · 2h 10m</li>
						<li class="stop">
							<span class="stop-rail"><span class="dot"></span></span>
							<div class="stop-info"><strong>Ajmer</strong><span>14 Nov · 10:20</span></div>
							<span class="stop-tag">Day trip</span>
						</li>
						<li class="leg"><Icon name="car" size={11} /> car · 3h 20m</li>
						<li class="stop">
							<span class="stop-rail"><span class="dot last"></span></span>
							<div class="stop-info"><strong>Udaipur</strong><span>15 Nov · 16:30</span></div>
							<span class="stop-tag">2 nights</span>
						</li>
					</ol>
					<div class="join-note">
						<span class="mini-av" style="--av-h: 320">N</span> Neha joins at Udaipur · 15 Nov
					</div>
					<div class="route-foot">
						<span><strong>6</strong> days</span>
						<span><strong>4</strong> stops</span>
						<span><strong>1</strong> late joiner</span>
					</div>
				{:else if panel === 1}
					<div class="panel-head"><strong>Expenses</strong><span>₹12,600 total</span></div>
					<ul class="expense-rows">
						<li>
							<span class="cat">🛏️</span>
							<div><strong>Haveli stay</strong><span>Aman paid · 3 nights</span></div>
							<b>₹6,000</b>
						</li>
						<li>
							<span class="cat">🍛</span>
							<div><strong>Dinner at Handi</strong><span>Riya paid · 3 people</span></div>
							<b>₹2,400</b>
						</li>
						<li>
							<span class="cat">🎟️</span>
							<div><strong>Hawa Mahal tickets</strong><span>Karan paid · 3 people</span></div>
							<b>₹800</b>
						</li>
						<li>
							<span class="cat">🚕</span>
							<div><strong>Car to Udaipur</strong><span>Aman paid · 3 people</span></div>
							<b>₹1,900</b>
						</li>
					</ul>
					<div class="callout">
						<div class="callout-head">
							<span class="mini-av" style="--av-h: 320">N</span><strong>Neha joined Day 4</strong>
						</div>
						<p>Earlier bills stay with the three who were already there.</p>
					</div>
				{:else if panel === 2}
					<div class="panel-head"><strong>Balances</strong><span class="live-dot">Live</span></div>
					<ul class="balance-rows">
						{#each members as member (member.name)}
							<li>
								<span class="mini-av" style="--av-h: {member.hue}">{member.initial}</span>
								<div class="balance-main">
									<div class="balance-label">
										<strong>{member.name}</strong>
										<span class:pos={member.net > 0} class:neg={member.net < 0}>
											{member.net > 0 ? '+' : '−'}₹{Math.abs(member.net).toLocaleString('en-IN')}
										</span>
									</div>
									<div class="bar">
										<span class:pos={member.net > 0} style="--w: {member.bar}%"></span>
									</div>
									<span class="balance-sub">paid {member.paid} · share {member.share}</span>
								</div>
							</li>
						{/each}
					</ul>
					<div class="net-strip">
						<span>7 raw debts</span><Icon name="arrow-right" size={12} /><strong>3 payments</strong>
					</div>
				{:else if panel === 3}
					<div class="panel-head"><strong>Activity</strong><span>Newest first</span></div>
					<ul class="feed">
						<li>
							<span class="feed-icon"><Icon name="receipt" size={12} /></span>
							<div><strong>Aman added “Dinner at Handi”</strong><span>₹2,400 · just now</span></div>
						</li>
						<li>
							<span class="feed-icon"><Icon name="wallet" size={12} /></span>
							<div><strong>Aman added “Car to Udaipur”</strong><span>₹1,900 · 1 h ago</span></div>
						</li>
						<li>
							<span class="feed-icon"><Icon name="users" size={12} /></span>
							<div><strong>Neha joined the trip</strong><span>Joined 15 Nov · 2 h ago</span></div>
						</li>
						<li>
							<span class="feed-icon"><Icon name="edit" size={12} /></span>
							<div><strong>Riya edited “Haveli stay”</strong><span>Yesterday · 18:42</span></div>
						</li>
						<li>
							<span class="feed-icon"><Icon name="route" size={12} /></span>
							<div><strong>Karan reordered the route</strong><span>Yesterday · 09:10</span></div>
						</li>
					</ul>
					<div class="foot-line">
						<Icon name="check" size={12} /> Every change keeps who, what and when.
					</div>
				{:else}
					<div class="panel-head">
						<strong>Settle up</strong><span class="closed-tag">Snapshot · 17 Nov</span>
					</div>
					<div class="settle-summary">
						<span>To move</span><strong>₹4,900</strong><span>in 3 payments</span>
					</div>
					<ul class="transfers">
						<li>
							<span class="mini-av" style="--av-h: 140">R</span><span class="transfer-names">
								Riya <Icon name="arrow-right" size={11} /> Aman
							</span><b>₹1,700</b><span class="upi">UPI</span>
						</li>
						<li>
							<span class="mini-av" style="--av-h: 240">K</span><span class="transfer-names">
								Karan <Icon name="arrow-right" size={11} /> Aman
							</span><b>₹2,900</b><span class="upi">UPI</span>
						</li>
						<li>
							<span class="mini-av" style="--av-h: 320">N</span><span class="transfer-names">
								Neha <Icon name="arrow-right" size={11} /> Aman
							</span><b>₹300</b><span class="upi">UPI</span>
						</li>
					</ul>
					<div class="settle-foot">
						<div class="fake-qr">
							{#each qrOrder as cell (cell)}
								<span class:on={qrCells.has(cell)}></span>
							{/each}
						</div>
						<div class="settle-copy">
							<strong>3 payments. Zero loose ends.</strong>
							<span>The plan is frozen with the trip, so the numbers cannot drift.</span>
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>
</div>

<style>
	.app-window {
		height: 100%;
		min-height: 0;
		display: grid;
		grid-template-rows: auto minmax(0, 1fr);
		border: 1px solid color-mix(in srgb, var(--line) 80%, transparent);
		border-radius: 22px;
		background: var(--surf);
		overflow: hidden;
		box-shadow:
			0 42px 90px -48px var(--sh),
			0 1px 0 color-mix(in srgb, #fff 30%, transparent) inset;
	}

	.window-bar {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 14px;
		border-bottom: 1px solid color-mix(in srgb, var(--line) 70%, transparent);
		background: color-mix(in srgb, var(--bg) 70%, var(--surf));
	}

	.window-dots {
		display: inline-flex;
		gap: 4px;
	}

	.window-dots i {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: color-mix(in srgb, var(--t3) 30%, transparent);
	}

	.window-url {
		flex: 1;
		padding: 3px 10px;
		border-radius: 6px;
		background: color-mix(in srgb, var(--bg) 82%, transparent);
		color: var(--t3);
		font-size: 0.64rem;
		font-weight: 600;
		letter-spacing: 0.01em;
		text-align: center;
	}

	.window-state {
		font-size: 0.68rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--good);
	}

	.window-state.closed {
		color: var(--warn);
	}

	.window-body {
		display: grid;
		grid-template-columns: 50px minmax(0, 1fr);
		min-height: 0;
	}

	.rail {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
		padding: 10px 0;
		border-right: 1px solid color-mix(in srgb, var(--line) 70%, transparent);
		background: color-mix(in srgb, var(--bg) 55%, var(--surf));
	}

	.rail-mark {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 9px;
		background: linear-gradient(135deg, var(--acc), var(--acc2));
		color: var(--on-acc);
		margin-bottom: 6px;
	}

	.rail-icon {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 9px;
		color: var(--t3);
	}

	.rail-icon.active {
		background: var(--tint);
		color: var(--acc-t);
	}

	.canvas {
		display: flex;
		flex-direction: column;
		min-width: 0;
		min-height: 0;
	}

	.app-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 15px 9px;
	}

	.trip-name {
		display: grid;
		gap: 1px;
		min-width: 0;
	}

	.trip-name strong {
		font-family: var(--font-display);
		font-size: 1.02rem;
		font-weight: 700;
		color: var(--t1);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.trip-name span {
		font-size: 0.62rem;
		font-weight: 600;
		color: var(--t3);
	}

	.app-people {
		display: flex;
		flex: 0 0 auto;
	}

	.mini-av {
		display: inline-grid;
		place-items: center;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		border: 1.5px solid var(--surf);
		background: hsl(calc(var(--h) + var(--av-h, 0)) 52% 84%);
		color: hsl(calc(var(--h) + var(--av-h, 0)) 58% 24%);
		font-size: 0.54rem;
		font-weight: 800;
		text-transform: uppercase;
		line-height: 1;
	}

	.app-people .mini-av + .mini-av {
		margin-left: -6px;
	}

	.app-tabs {
		display: flex;
		gap: 14px;
		padding: 0 15px;
		border-bottom: 1px solid color-mix(in srgb, var(--line) 70%, transparent);
		font-size: 0.64rem;
		font-weight: 700;
		color: var(--t3);
	}

	.app-tabs span {
		padding: 7px 0 8px;
		border-bottom: 2px solid transparent;
	}

	.app-tabs span.active {
		color: var(--acc-t);
		border-bottom-color: var(--acc);
	}

	.panel {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		padding: 13px 15px 15px;
		overflow: hidden;
	}

	.panel > :last-child {
		margin-top: auto;
	}

	.expense-rows,
	.balance-rows,
	.feed,
	.transfers {
		margin-bottom: 10px;
	}

	.panel-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
		margin-bottom: 11px;
	}

	.panel-head strong {
		font-family: var(--font-display);
		font-size: 0.82rem;
		color: var(--t1);
	}

	.panel-head span {
		font-size: 0.6rem;
		font-weight: 700;
		color: var(--t3);
	}

	.panel-head .live-dot {
		color: var(--good);
	}

	.panel-head .closed-tag {
		color: var(--warn);
	}

	.settle-summary {
		display: flex;
		align-items: baseline;
		gap: 7px;
		margin-bottom: 8px;
		padding: 7px 9px;
		border-radius: 9px;
		background: var(--good-tint);
		color: var(--good);
		font-size: 0.56rem;
		font-weight: 600;
	}

	.settle-summary strong {
		font-family: var(--font-display);
		font-size: 0.82rem;
	}

	.settle-summary span:last-child {
		margin-left: auto;
	}

	/* Route */
	.stops {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.stop {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.stop-rail {
		width: 12px;
		display: grid;
		place-items: center;
		flex: 0 0 auto;
	}

	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--acc);
		box-shadow: 0 0 0 3px var(--tint);
	}

	.dot.last {
		background: var(--acc2);
		box-shadow: 0 0 0 3px var(--tint2);
	}

	.stop-info {
		display: flex;
		align-items: baseline;
		gap: 7px;
		min-width: 0;
	}

	.stop-info strong {
		font-size: 0.78rem;
		color: var(--t1);
	}

	.stop-info span {
		font-size: 0.6rem;
		color: var(--t3);
	}

	.stop-tag {
		margin-left: auto;
		font-size: 0.54rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: var(--acc2-t);
	}

	.leg {
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 3px 0 3px 21px;
		font-size: 0.58rem;
		font-weight: 600;
		color: var(--t3);
	}

	.join-note {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 10px;
		padding: 7px 9px;
		border-radius: 9px;
		background: var(--tint2);
		color: var(--acc2-t);
		font-size: 0.62rem;
		font-weight: 700;
	}

	.route-foot {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		margin-top: 12px;
		padding-top: 10px;
		border-top: 1px dashed var(--line);
		font-size: 0.56rem;
		color: var(--t3);
	}

	.route-foot strong {
		font-size: 0.62rem;
		color: var(--t1);
	}

	/* Expenses */
	.expense-rows,
	.balance-rows,
	.feed,
	.transfers {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.expense-rows li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 7px 0;
		border-bottom: 1px dashed color-mix(in srgb, var(--line) 75%, transparent);
	}

	.expense-rows li:last-child {
		border-bottom: 0;
	}

	.cat {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 8px;
		background: var(--chip);
		font-size: 0.76rem;
		flex: 0 0 auto;
	}

	.expense-rows div {
		display: grid;
		gap: 1px;
		flex: 1;
		min-width: 0;
	}

	.expense-rows strong {
		font-size: 0.72rem;
		color: var(--t1);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.expense-rows div span {
		font-size: 0.58rem;
		color: var(--t3);
	}

	.expense-rows b {
		font-size: 0.72rem;
		color: var(--t1);
		font-variant-numeric: tabular-nums;
	}

	.callout {
		margin-top: 9px;
		padding: 9px 10px;
		border-radius: 10px;
		background: var(--tint2);
	}

	.callout-head {
		display: flex;
		align-items: center;
		gap: 5px;
		color: var(--acc2-t);
		font-size: 0.64rem;
	}

	.callout p {
		margin-top: 2px;
		font-size: 0.58rem;
		color: var(--t3);
		line-height: 1.4;
	}

	/* Balances */
	.balance-rows {
		display: grid;
		gap: 8px;
	}

	.balance-rows li {
		display: flex;
		align-items: center;
		gap: 7px;
	}

	.balance-main {
		flex: 1;
		min-width: 0;
	}

	.balance-label {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
	}

	.balance-label strong {
		font-size: 0.72rem;
		color: var(--t1);
	}

	.balance-label span {
		font-size: 0.6rem;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.balance-label .pos {
		color: var(--good);
	}

	.balance-label .neg {
		color: var(--bad);
	}

	.bar {
		height: 5px;
		border-radius: 999px;
		background: var(--chip);
		margin-top: 4px;
		overflow: hidden;
	}

	.bar span {
		display: block;
		width: var(--w);
		height: 100%;
		border-radius: inherit;
		background: var(--bad);
	}

	.bar span.pos {
		background: var(--good);
	}

	.balance-sub {
		display: block;
		margin-top: 2px;
		font-size: 0.52rem;
		color: var(--t3);
	}

	.net-strip {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 7px;
		margin-top: 11px;
		padding: 8px;
		border-radius: 9px;
		background: var(--chip);
		font-size: 0.62rem;
		color: var(--t3);
	}

	.net-strip strong {
		color: var(--good);
	}

	/* Activity */
	.feed {
		display: grid;
		gap: 3px;
	}

	.feed li {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 0;
	}

	.feed-icon {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		border-radius: 8px;
		background: var(--chip);
		color: var(--acc-t);
		flex: 0 0 auto;
	}

	.feed div {
		display: grid;
		gap: 1px;
	}

	.feed strong {
		font-size: 0.68rem;
		color: var(--t1);
	}

	.feed div span {
		font-size: 0.56rem;
		color: var(--t3);
	}

	.foot-line {
		display: flex;
		align-items: center;
		gap: 5px;
		margin-top: 10px;
		padding-top: 10px;
		border-top: 1px dashed var(--line);
		font-size: 0.58rem;
		color: var(--t3);
	}

	/* Settlement */
	.transfers {
		display: grid;
		gap: 5px;
	}

	.transfers li {
		display: flex;
		align-items: center;
		gap: 7px;
		padding: 6px 0;
	}

	.transfer-names {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		flex: 1;
		font-size: 0.68rem;
		color: var(--t2);
		min-width: 0;
	}

	.transfer-names :global(svg) {
		color: var(--t3);
	}

	.transfers b {
		font-size: 0.7rem;
		color: var(--t1);
		font-variant-numeric: tabular-nums;
	}

	.upi {
		padding: 2px 5px;
		border-radius: 4px;
		background: var(--tint);
		color: var(--acc-t);
		font-size: 0.5rem;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.settle-foot {
		display: flex;
		align-items: center;
		gap: 9px;
		margin-top: 11px;
		padding: 10px;
		border-radius: 10px;
		background: var(--chip);
	}

	.fake-qr {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 1px;
		width: 44px;
		height: 44px;
		padding: 2px;
		border-radius: 4px;
		background: #fff;
		flex: 0 0 auto;
	}

	.fake-qr span {
		background: transparent;
	}

	.fake-qr span.on {
		background: #241f3d;
		border-radius: 0.5px;
	}

	.settle-copy {
		display: grid;
		gap: 1px;
		min-width: 0;
	}

	.settle-copy strong {
		font-size: 0.64rem;
		color: var(--t1);
	}

	.settle-copy span {
		font-size: 0.55rem;
		color: var(--t3);
		line-height: 1.4;
	}

	@media (max-width: 560px) {
		.window-bar {
			padding: 8px 10px;
		}
		.window-body {
			grid-template-columns: 36px minmax(0, 1fr);
		}
		.rail {
			padding: 6px 0;
			gap: 5px;
		}
		.rail-mark,
		.rail-icon {
			width: 22px;
			height: 22px;
			border-radius: 7px;
		}
		.app-head {
			padding: 8px 10px 5px;
		}
		.trip-name strong {
			font-size: 0.88rem;
		}
		.trip-name span {
			font-size: 0.55rem;
		}
		.mini-av {
			width: 18px;
			height: 18px;
			font-size: 0.48rem;
		}
		.app-tabs {
			padding: 0 10px;
			gap: 10px;
			font-size: 0.58rem;
		}
		.app-tabs span {
			padding: 5px 0 6px;
		}
		.panel {
			padding: 10px;
		}
		.panel-head {
			margin-bottom: 7px;
		}
		.panel-head strong {
			font-size: 0.76rem;
		}
		.panel-head span {
			font-size: 0.54rem;
		}
		.stop-info strong {
			font-size: 0.72rem;
		}
		.stop-info span {
			font-size: 0.54rem;
		}
		.stop-tag {
			font-size: 0.48rem;
		}
		.leg {
			padding: 2px 0 2px 16px;
			font-size: 0.52rem;
		}
		.join-note {
			margin-top: 6px;
			padding: 5px 7px;
			font-size: 0.56rem;
		}
		.route-foot {
			margin-top: 6px;
			padding-top: 6px;
			font-size: 0.52rem;
		}
		.expense-rows li {
			padding: 4px 0;
			gap: 6px;
		}
		.cat {
			width: 24px;
			height: 24px;
			font-size: 0.68rem;
		}
		.expense-rows strong {
			font-size: 0.66rem;
		}
		.expense-rows div span {
			font-size: 0.52rem;
		}
		.expense-rows b {
			font-size: 0.66rem;
		}
		.callout {
			margin-top: 6px;
			padding: 6px 8px;
		}
		.callout p {
			font-size: 0.52rem;
		}
		.balance-rows {
			gap: 5px;
		}
		.balance-label strong {
			font-size: 0.66rem;
		}
		.balance-label span {
			font-size: 0.54rem;
		}
		.balance-sub {
			font-size: 0.48rem;
		}
		.net-strip {
			margin-top: 6px;
			padding: 5px;
			font-size: 0.56rem;
		}
		.feed li {
			padding: 4px 0;
			gap: 6px;
		}
		.feed-icon {
			width: 20px;
			height: 20px;
		}
		.feed strong {
			font-size: 0.62rem;
		}
		.feed div span {
			font-size: 0.5rem;
		}
		.foot-line {
			margin-top: 6px;
			padding-top: 6px;
			font-size: 0.52rem;
		}
		.transfers li {
			padding: 4px 0;
			gap: 5px;
		}
		.transfer-names {
			font-size: 0.62rem;
		}
		.transfers b {
			font-size: 0.64rem;
		}
		.upi {
			padding: 1px 4px;
			font-size: 0.46rem;
		}
		.settle-summary {
			padding: 5px 7px;
			font-size: 0.52rem;
		}
		.settle-summary strong {
			font-size: 0.74rem;
		}
		.settle-foot {
			margin-top: 6px;
			padding: 6px 8px;
			gap: 7px;
		}
		.fake-qr {
			width: 34px;
			height: 34px;
		}
		.settle-copy strong {
			font-size: 0.58rem;
		}
		.settle-copy span {
			font-size: 0.48rem;
		}
	}
</style>
