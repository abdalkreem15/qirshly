<script lang="ts">
	import { getContext } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { I18N_CONTEXT, translate, type Localization } from '#lib/i18n.js';

	const localization = getContext<Localization | undefined>(I18N_CONTEXT);
	const t = (text: string) => translate(localization?.locale ?? 'en', text);
	const title = $derived(page.status === 404 ? t('Page not found') : t('Something went wrong'));
</script>

<div class="flex min-h-[60vh] items-center justify-center py-12">
	<div
		class="w-full max-w-md rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 text-center shadow-2xl shadow-black/20 sm:p-8"
	>
		<p class="text-sm font-semibold tracking-[0.18em] text-indigo-400 uppercase">
			{page.status}
		</p>
		<h1 class="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">{title}</h1>
		<a
			href={resolve('/')}
			class="mt-6 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
		>
			{t('Dashboard')}
		</a>
	</div>
</div>
