<script lang="ts">
	import { getContext } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { I18N_CONTEXT, translate, type Localization } from '#lib/i18n.js';

	const localization = getContext<Localization | undefined>(I18N_CONTEXT);
	const t = (text: string) => translate(localization?.locale ?? 'en', text);
	const title = $derived(page.status === 404 ? t('Page not found') : t('Something went wrong'));
</script>

<div class="flex min-h-[60vh] items-center justify-center py-12">
	<div class="w-full max-w-md text-center">
		<span
			class="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[var(--expense-soft)] text-[var(--expense)]"
		>
			<AppIcon name="alert" class="h-6 w-6" />
		</span>
		<p class="kicker mt-5">{page.status}</p>
		<h1 class="display-title mt-2 text-3xl sm:text-4xl">{title}</h1>
		<a href={resolve('/')} class="btn btn-primary mt-7">
			<AppIcon name="arrow-left" class="hidden h-4 w-4 rtl:block" />
			{t('Dashboard')}
			<AppIcon name="arrow-right" class="h-4 w-4 rtl:hidden" />
		</a>
	</div>
</div>
