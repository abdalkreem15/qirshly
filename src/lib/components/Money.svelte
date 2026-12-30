<script lang="ts">
	import { getLocalization, formatCurrencyParts } from '#lib/i18n.js';

	type MoneySign = 'none' | 'income' | 'expense' | 'signed';

	let {
		amount,
		sign = 'none',
		class: className = ''
	}: {
		amount: number;
		sign?: MoneySign;
		class?: string;
	} = $props();

	const localization = getLocalization();
	let locale = $derived(localization.locale);

	let formatted = $derived.by(() => {
		const magnitude = Math.abs(amount);

		if (sign === 'expense') {
			return formatCurrencyParts(-magnitude, locale, 'auto');
		}

		if (sign === 'income') {
			return formatCurrencyParts(magnitude, locale, 'always');
		}

		if (sign === 'signed') {
			return formatCurrencyParts(amount, locale, 'auto');
		}

		return formatCurrencyParts(magnitude, locale, 'never');
	});
</script>

<bdi class="money {className}" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
	{#each formatted as part, index (index)}{#if part.type === 'currency'}<span
				class="money-currency"
			>
				{part.value}
			</span>{:else if part.type === 'plusSign' || part.type === 'minusSign'}<span
				class="money-sign"
			>
				{part.value}
			</span>{:else if part.type === 'decimal' || part.type === 'fraction'}<span
				class="money-fraction"
			>
				{part.value}
			</span>{:else}<span>{part.value}</span>{/if}{/each}
</bdi>
