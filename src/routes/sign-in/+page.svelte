<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { getLocalization } from '#lib/i18n.js';

	interface ActionFormResult {
		error?: string;
		name?: string;
	}

	let { data, form }: { data: { deleted: boolean }; form: ActionFormResult | null } = $props();
	const { t } = getLocalization();

	let name = $state('');
	let password = $state('');
</script>

<div class="flex min-h-[calc(100dvh-88px)] items-center justify-center py-8">
	<div
		class="grid w-full max-w-4xl overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 shadow-2xl shadow-black/20 backdrop-blur md:grid-cols-[0.9fr_1.1fr]"
	>
		<section
			class="relative hidden min-h-127.5 flex-col justify-between overflow-hidden border-r border-slate-800 p-8 md:flex"
		>
			<div
				class="absolute -top-24 -right-24 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl"
			></div>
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

		<div class="p-5 sm:p-9">
			<div class="mb-8">
				<p class="text-sm font-medium text-indigo-400">{t('Welcome back')}</p>
				<h1 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
					{t('Sign in to qirshly')}
				</h1>
			</div>

			{#if data.deleted}
				<div
					role="status"
					class="mb-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
				>
					{t('Your account has been deleted.')}
				</div>
			{/if}

			{#if form?.error}
				<div
					role="alert"
					class="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
				>
					{t(form.error)}
				</div>
			{/if}

			<form method="POST" action="?/signin" use:enhance class="space-y-5">
				<div>
					<label for="signin-name" class="mb-2 block text-sm font-medium text-slate-300">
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
						class="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
					/>
				</div>

				<div>
					<label for="signin-password" class="mb-2 block text-sm font-medium text-slate-300">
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
						class="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
					/>
				</div>

				<button
					type="submit"
					class="w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-500 active:scale-[0.99]"
				>
					{t('Sign in')}
				</button>
			</form>

			<p class="mt-7 text-center text-sm text-slate-400">
				{t("Don't have an account?")}
				<a
					href={resolve('/sign-up')}
					class="font-medium text-indigo-400 transition hover:text-indigo-300"
				>
					{t('Sign up')}
				</a>
			</p>
		</div>
	</div>
</div>
