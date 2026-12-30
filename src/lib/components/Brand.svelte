<script lang="ts">
	import { getLocalization } from '#lib/i18n.js';

	let { showTagline = true }: { showTagline?: boolean } = $props();
	const localization = getLocalization();
	const { t } = localization;
	let locale = $derived(localization.locale);
</script>

<span class="brand">
	<span class="brand-mark" aria-hidden="true">{locale === 'ar' ? 'ق' : 'q'}</span>
	<span class="brand-copy">
		<span class="brand-name" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
			{locale === 'ar' ? 'قرشلي' : 'qirshly'}
		</span>
		{#if showTagline}
			<span class="mt-0.5 hidden text-[0.7rem] leading-tight text-[var(--muted)] sm:block">
				{t('MONEY, MADE CLEAR')}
			</span>
		{/if}
	</span>
</span>
