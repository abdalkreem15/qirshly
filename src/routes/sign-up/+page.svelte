<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { onMount, tick, untrack } from 'svelte';
	import { getLocalization } from '#lib/i18n.js';

	interface ActionFormResult {
		error?: string;
		name?: string;
		email?: string;
		baseIncome?: string;
		monthlyIncomeDay?: string;
		currentBalance?: string;
	}

	let { form }: { form: ActionFormResult | null } = $props();
	const { t } = getLocalization();

	let name = $state(untrack(() => form?.name ?? ''));
	let email = $state(untrack(() => form?.email ?? ''));
	let password = $state('');
	let baseIncome = $state(untrack(() => form?.baseIncome ?? '0'));
	let monthlyIncomeDay = $state(untrack(() => form?.monthlyIncomeDay ?? '1'));
	let currentBalance = $state(untrack(() => form?.currentBalance ?? ''));
	let timezone = $state('Africa/Cairo');
	let errorPanel = $state<HTMLDivElement>();

	onMount(() => {
		const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
		if (resolved) timezone = resolved;
	});

	const inputClass =
		'w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-base text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none sm:text-sm';
	const labelClass = 'mb-2 block text-sm font-medium text-slate-200';
	const sectionTitleClass = 'text-sm font-semibold text-indigo-300';
</script>

<div class="flex flex-1 flex-col py-2 sm:py-6">
	<div
		class="mx-auto w-full max-w-xl rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 shadow-2xl shadow-black/20 backdrop-blur sm:p-9"
	>
		<div class="mb-6 sm:mb-7">
			<p class="text-sm font-medium text-indigo-400">{t('Start your qirshly workspace')}</p>
			<h1 class="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
				{t('Create your account')}
			</h1>
		</div>

		{#if form?.error}
			<div
				bind:this={errorPanel}
				role="alert"
				tabindex="-1"
				class="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm leading-5 text-rose-200 outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
			>
				{t(form.error)}
			</div>
		{/if}

		<form
			method="POST"
			action="?/signup"
			class="space-y-6"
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
			<input type="hidden" name="timezone" value={timezone} />

			<section aria-labelledby="signup-account-heading" class="space-y-4">
				<h2 id="signup-account-heading" class={sectionTitleClass}>{t('Account details')}</h2>

				<div>
					<label for="signup-name" class={labelClass}>{t('Name')}</label>
					<input
						id="signup-name"
						type="text"
						name="name"
						bind:value={name}
						required
						minlength="2"
						maxlength="32"
						autocomplete="name"
						autocapitalize="words"
						placeholder={t('Your name')}
						class={inputClass}
					/>
				</div>

				<div>
					<label for="signup-email" class={labelClass}>{t('Email')}</label>
					<input
						id="signup-email"
						type="email"
						name="email"
						bind:value={email}
						required
						maxlength="254"
						autocomplete="email"
						inputmode="email"
						autocapitalize="none"
						autocorrect="off"
						spellcheck="false"
						placeholder={t('you@example.com')}
						class={inputClass}
					/>
				</div>

				<div>
					<label for="signup-password" class={labelClass}>{t('Password')}</label>
					<input
						id="signup-password"
						type="password"
						name="password"
						bind:value={password}
						required
						minlength="8"
						maxlength="1024"
						autocomplete="new-password"
						aria-describedby="signup-password-hint"
						placeholder="••••••••••••"
						class={inputClass}
					/>
					<p id="signup-password-hint" class="mt-1.5 text-xs leading-relaxed text-slate-400">
						{t('At least 8 characters, including a letter and a number.')}
					</p>
				</div>
			</section>

			<section
				aria-labelledby="signup-income-heading"
				class="space-y-4 border-t border-slate-800/80 pt-6"
			>
				<h2 id="signup-income-heading" class={sectionTitleClass}>{t('Income and balance')}</h2>

				<div class="space-y-3">
					<div class="grid grid-cols-[minmax(0,1fr)_7rem] items-end gap-3 sm:grid-cols-2 sm:gap-4">
						<div class="min-w-0">
							<label for="signup-base-income" class="{labelClass} min-h-10 leading-5 sm:min-h-0">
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
								inputmode="decimal"
								class={inputClass}
							/>
						</div>

						<div class="min-w-0">
							<label for="signup-income-day" class="{labelClass} min-h-10 leading-5 sm:min-h-0">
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
								inputmode="numeric"
								class={inputClass}
							/>
						</div>
					</div>

					<p class="text-xs leading-relaxed text-slate-400">
						{t('Base income is added automatically each month on the day you choose.')}
					</p>
				</div>

				<div>
					<label for="signup-current-balance" class={labelClass}>
						{t('Current balance')}
						<span class="text-xs font-normal text-slate-400">({t('Optional')})</span>
					</label>
					<input
						id="signup-current-balance"
						type="number"
						name="currentBalance"
						bind:value={currentBalance}
						min="0"
						max="1000000000"
						step="0.01"
						inputmode="decimal"
						placeholder="0.00"
						aria-describedby="signup-current-balance-hint"
						class={inputClass}
					/>
					<p id="signup-current-balance-hint" class="mt-1.5 text-xs leading-relaxed text-slate-400">
						{t(
							'Record what you already have. If this month’s payday has passed, include that income here.'
						)}
					</p>
				</div>
			</section>

			<button
				type="submit"
				class="min-h-12 w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 active:scale-[0.99]"
			>
				{t('Create account')}
			</button>
		</form>

		<p class="mt-5 text-center text-sm leading-6 text-slate-400 sm:mt-6">
			<span>{t('Already have an account?')}</span>
			<a
				href={resolve('/sign-in')}
				class="inline-flex min-h-11 items-center px-1 align-middle font-medium text-indigo-400 transition hover:text-indigo-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 sm:min-h-0 sm:px-0"
			>
				{t('Sign in')}
			</a>
		</p>
	</div>
</div>
