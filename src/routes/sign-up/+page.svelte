<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { onMount, tick, untrack } from 'svelte';
	import AppIcon from '#lib/components/AppIcon.svelte';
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
</script>

<div class="flex flex-1 flex-col py-3 sm:py-8">
	<div class="mx-auto w-full max-w-3xl">
		<header class="mb-5 sm:mb-7">
			<p class="kicker flex items-center gap-2">
				<span class="h-px w-5 bg-[var(--accent)]" aria-hidden="true"></span>
				{t('Start your qirshly workspace')}
			</p>
			<h1 class="display-title mt-2">{t('Create your account')}</h1>
		</header>

		<div class="panel shadow-[var(--shadow-soft)]">
			{#if form?.error}
				<div
					bind:this={errorPanel}
					role="alert"
					tabindex="-1"
					class="notice notice-error mb-5 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
				>
					<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
					<p class="min-w-0">{t(form.error)}</p>
				</div>
			{/if}

			<form
				method="POST"
				action="?/signup"
				class="space-y-6"
				{@attach enhance(() => {
					return async ({ result, update }) => {
						if (result.type === 'failure') {
							await update({ reset: false });
							await tick();
							errorPanel?.focus();
						} else {
							await update();
						}
					};
				})}
			>
				<input type="hidden" name="timezone" value={timezone} />

				<section aria-labelledby="signup-account-heading" class="space-y-4">
					<div class="flex items-start gap-3 border-b border-[var(--line)] pb-3">
						<span
							class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
						>
							<AppIcon name="profile" class="h-4 w-4" />
						</span>
						<div>
							<p class="kicker" aria-hidden="true">01</p>
							<h2 id="signup-account-heading" class="section-title text-lg">
								{t('Account details')}
							</h2>
						</div>
					</div>

					<div class="grid gap-4 sm:grid-cols-2">
						<div class="sm:col-span-2">
							<label for="signup-name" class="field-label">{t('Name')}</label>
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
								class="field"
							/>
						</div>

						<div class="sm:col-span-2">
							<label for="signup-email" class="field-label">{t('Email')}</label>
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
								class="field"
							/>
						</div>

						<div class="sm:col-span-2">
							<label for="signup-password" class="field-label">{t('Password')}</label>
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
								class="field"
							/>
							<p id="signup-password-hint" class="field-hint">
								{t('At least 8 characters, including a letter and a number.')}
							</p>
						</div>
					</div>
				</section>

				<section
					aria-labelledby="signup-income-heading"
					class="space-y-4 border-t border-[var(--line)] pt-6"
				>
					<div class="flex items-start gap-3 border-b border-[var(--line)] pb-3">
						<span
							class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--income-soft)] text-[var(--income)]"
						>
							<AppIcon name="wallet" class="h-4 w-4" />
						</span>
						<div>
							<p class="kicker" aria-hidden="true">02</p>
							<h2 id="signup-income-heading" class="section-title text-lg">
								{t('Income and balance')}
							</h2>
						</div>
					</div>

					<div class="space-y-2">
						<div
							class="grid grid-cols-[minmax(0,1fr)_7rem] items-end gap-3 sm:grid-cols-2 sm:gap-4"
						>
							<div class="min-w-0">
								<label for="signup-base-income" class="field-label min-h-10 leading-5 sm:min-h-0">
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
									class="field num"
								/>
							</div>

							<div class="min-w-0">
								<label for="signup-income-day" class="field-label min-h-10 leading-5 sm:min-h-0">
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
									class="field num"
								/>
							</div>
						</div>

						<p class="field-hint">
							{t('Base income is added automatically each month on the day you choose.')}
						</p>
					</div>

					<div>
						<label for="signup-current-balance" class="field-label">
							{t('Current balance')}
							<span class="ms-1 text-xs font-normal text-[var(--muted)]">({t('Optional')})</span>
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
							class="field num"
						/>
						<p id="signup-current-balance-hint" class="field-hint">
							{t(
								'Record what you already have. If this month’s payday has passed, include that income here.'
							)}
						</p>
					</div>
				</section>

				<button type="submit" class="btn btn-primary min-h-12 w-full">
					{t('Create account')}
				</button>
			</form>

			<p class="mt-5 border-t border-[var(--line)] pt-5 text-center text-sm text-[var(--muted)]">
				<span>{t('Already have an account?')}</span>
				<a
					href={resolve('/sign-in')}
					class="link ms-1 inline-flex min-h-11 items-center sm:min-h-0"
				>
					{t('Sign in')}
				</a>
			</p>
		</div>
	</div>
</div>
