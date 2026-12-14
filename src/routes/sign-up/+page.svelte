<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { getLocalization } from '#lib/i18n.js';

	interface ActionFormResult {
		error?: string;
		name?: string;
		email?: string;
	}

	let { form }: { form: ActionFormResult | null } = $props();
	const { t } = getLocalization();

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let baseIncome = $state('0');
	let monthlyIncomeDay = $state('1');
	let currentBalance = $state('');
	let timezone = $state('Africa/Cairo');

	onMount(() => {
		const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (resolved) timezone = resolved;
	});
</script>

<div class="flex min-h-[calc(100dvh-88px)] items-center justify-center py-8">
	<div
		class="w-full max-w-xl rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-2xl shadow-black/20 backdrop-blur sm:p-9"
	>
		<div class="mb-7">
			<p class="text-sm font-medium text-indigo-400">{t('Start your qirshly workspace')}</p>
			<h1 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
				{t('Create your account')}
			</h1>
		</div>

		{#if form?.error}
			<div
				role="alert"
				class="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
			>
				{t(form.error)}
			</div>
		{/if}

		<form method="POST" action="?/signup" use:enhance class="space-y-4">
			<input type="hidden" name="timezone" value={timezone} />
			<div>
				<label for="signup-name" class="mb-1 block text-sm text-slate-300">{t('Name')}</label>
				<input
					id="signup-name"
					type="text"
					name="name"
					bind:value={name}
					required
					minlength="2"
					maxlength="32"
					placeholder={t('Your name')}
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</div>

			<div>
				<label for="signup-email" class="mb-1 block text-sm text-slate-300">{t('Email')}</label>
				<input
					id="signup-email"
					type="email"
					name="email"
					bind:value={email}
					required
					maxlength="254"
					placeholder={t('you@example.com')}
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</div>

			<div>
				<label for="signup-password" class="mb-1 block text-sm text-slate-300">
					{t('Password')}
				</label>
				<input
					id="signup-password"
					type="password"
					name="password"
					bind:value={password}
					required
					minlength="8"
					maxlength="1024"
					placeholder="••••••••••••"
					class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
				/>
			</div>

			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label for="signup-base-income" class="mb-1 block text-sm text-slate-300">
						{t('Base income')}
					</label>
					<input
						id="signup-base-income"
						type="number"
						name="baseIncome"
						bind:value={baseIncome}
						required
						min="0"
						max="1000000000"
						step="0.01"
						class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
					/>
				</div>

				<div>
					<label for="signup-income-day" class="mb-1 block text-sm text-slate-300">
						{t('Monthly income day (1–31)')}
					</label>
					<input
						id="signup-income-day"
						type="number"
						name="monthlyIncomeDay"
						bind:value={monthlyIncomeDay}
						required
						min="1"
						max="31"
						class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
					/>
				</div>
			</div>

			<p class="-mt-2 text-xs leading-relaxed text-slate-500">
				{t('Base income is added automatically each month on the day you choose.')}
			</p>

			<div>
				<label for="signup-current-balance" class="mb-1 block text-sm text-slate-300">
					{t('Current balance')}
					<span class="text-xs font-normal text-slate-500">({t('Optional')})</span>
				</label>
				<input
					id="signup-current-balance"
					type="number"
					name="currentBalance"
					bind:value={currentBalance}
					min="0"
					max="1000000000"
					step="0.01"
					placeholder="0.00"
					class="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-indigo-500 focus:outline-none"
				/>
				<p class="mt-1 text-xs leading-relaxed text-slate-500">
					{t(
						'Record what you already have. If this month’s payday has passed, include that income here.'
					)}
				</p>
			</div>

			<button
				type="submit"
				class="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
			>
				{t('Create account')}
			</button>
		</form>

		<p class="mt-6 text-center text-sm text-slate-400">
			{t('Already have an account?')}
			<a href={resolve('/sign-in')} class="text-indigo-400 hover:underline">{t('Sign in')}</a>
		</p>
	</div>
</div>
