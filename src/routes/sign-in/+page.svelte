<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { tick, untrack } from 'svelte';
	import { getLocalization } from '#lib/i18n.js';

	interface ActionFormResult {
		error?: string;
		name?: string;
	}

	let { data, form }: { data: { deleted: boolean }; form: ActionFormResult | null } = $props();
	const { t } = getLocalization();

	let name = $state(untrack(() => form?.name ?? ''));
	let password = $state('');
	let errorPanel = $state<HTMLDivElement>();

	const inputClass =
		'w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-base text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none sm:text-sm';
</script>

<div class="flex flex-1 flex-col items-center justify-center py-3 sm:py-6">
	<div
		class="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-2xl shadow-black/20 backdrop-blur md:grid-cols-[0.9fr_1.1fr]"
	>
		<section
			class="relative hidden min-h-127.5 flex-col justify-between overflow-hidden border-e border-slate-800 p-8 md:flex"
		>
			<div class="absolute -end-24 -top-24 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl"></div>
			<div class="relative">
				<span
					class="inline-flex rounded-full border border-indigo-400/20 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300"
				>
					{t('Personal finance, simplified')}
				</span>
			</div>
			<div class="relative">
				<h2 class="max-w-xs text-4xl leading-tight font-bold tracking-tight text-white">
					{t('Know where every qirsh goes.')}
				</h2>
				<p class="mt-4 max-w-sm text-sm leading-6 text-slate-400">
					{t(
						'Track spending, build savings, and keep your monthly budget moving in the right direction.'
					)}
				</p>
			</div>
			<div class="relative flex items-center gap-3 text-xs text-slate-500">
				<span class="h-px w-8 bg-slate-700"></span>
				{t('qirshly budget workspace')}
			</div>
		</section>

		<div class="p-4 sm:p-9">
			<div class="mb-6 sm:mb-8">
				<p class="text-sm font-medium text-indigo-400">{t('Welcome back')}</p>
				<h1 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
					{t('Sign in to qirshly')}
				</h1>
			</div>

			{#if data.deleted}
				<div
					role="status"
					class="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300 sm:mb-5"
				>
					{t('Your account has been deleted.')}
				</div>
			{/if}

			{#if form?.error}
				<div
					bind:this={errorPanel}
					role="alert"
					tabindex="-1"
					class="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm leading-5 text-rose-200 outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70 sm:mb-5"
				>
					{t(form.error)}
				</div>
			{/if}

			<form
				method="POST"
				action="?/signin"
				class="space-y-4 sm:space-y-5"
				use:enhance={() => {
					return async ({ result, update }) => {
						if (result.type === 'failure') {
							await update({ reset: false });
							await tick();
							errorPanel?.focus();
						} else {
							await update();
						}
					};
				}}
			>
				<div>
					<label for="signin-name" class="mb-2 block text-sm font-medium text-slate-200">
						{t('Name or email')}
					</label>
					<input
						id="signin-name"
						type="text"
						name="name"
						bind:value={name}
						required
						autocomplete="username"
						autocapitalize="none"
						autocorrect="off"
						spellcheck="false"
						placeholder={t('Your name or email')}
						class={inputClass}
					/>
				</div>

				<div>
					<label for="signin-password" class="mb-2 block text-sm font-medium text-slate-200">
						{t('Password')}
					</label>
					<input
						id="signin-password"
						type="password"
						name="password"
						bind:value={password}
						required
						autocomplete="current-password"
						placeholder="••••••••"
						class={inputClass}
					/>
				</div>

				<button
					type="submit"
					class="min-h-12 w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 active:scale-[0.99]"
				>
					{t('Sign in')}
				</button>
			</form>

			<p class="mt-5 text-center text-sm leading-6 text-slate-400 sm:mt-7">
				<span>{t("Don't have an account?")}</span>
				<a
					href={resolve('/sign-up')}
					class="inline-flex min-h-11 items-center px-1 align-middle font-medium text-indigo-400 transition hover:text-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 sm:min-h-0 sm:px-0"
				>
					{t('Sign up')}
				</a>
			</p>
		</div>
	</div>
</div>
