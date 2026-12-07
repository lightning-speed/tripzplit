<script lang="ts">
	import { formatMinor, formatMinorCompact } from '#lib/domain/money';

	let {
		amount,
		currency,
		sign = 'auto',
		compact = false,
		class: klass = '',
		showDecimals = true
	}: {
		amount: number;
		currency: string;
		sign?: 'auto' | 'never' | 'always' | 'exceptZero';
		compact?: boolean;
		class?: string;
		showDecimals?: boolean;
	} = $props();

	const text = $derived(
		compact
			? formatMinorCompact(amount, currency)
			: formatMinor(amount, currency, { signDisplay: sign, showDecimals })
	);
</script>

<span class="money {klass}">{text}</span>
