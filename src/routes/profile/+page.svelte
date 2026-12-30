<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { getLocalization } from '#lib/i18n.js';

	interface ActionFormResult {
		error?: string;
		scope?: 'deleteAccount';
		success?: boolean;
		name?: string;
		email?: string;
		baseIncome?: number;
		monthlyIncomeDay?: number;
		timezone?: string;
	}

	interface User {
		name: string;
		email: string;
		baseIncome: number;
		monthlyIncomeDay: number;
		timezone: string;
	}

	let { data, form }: { data: { user: User }; form: ActionFormResult | null } = $props();
	const localization = getLocalization();
	const { t } = localization;
	let locale = $derived(localization.locale);

	let name = $state('');
	let email = $state('');
	let baseIncome = $state('');
	let monthlyIncomeDay = $state('');
	let timezone = $state('');
	let deletePassword = $state('');
	let syncedKey = $state<string | null>(null);
	let saving = $state(false);
	let deleting = $state(false);

	let timezones = $derived.by(() => {
		const supported = (
			Intl as typeof Intl & { supportedValuesOf?: (key: string) => string[] }
		).supportedValuesOf?.('timeZone') ?? [
			'Africa/Cairo',
			'Africa/Casablanca',
			'Africa/Nairobi',
			'Asia/Dubai',
			'Asia/Riyadh',
			'Europe/London',
			'Europe/Paris',
			'UTC'
		];
		const zones = [...supported];
		if (timezone && !zones.includes(timezone)) zones.push(timezone);
		return zones.sort((a, b) => a.localeCompare(b));
	});

	$effect(() => {
		const user = data.user;
		// Avoid replacing in-progress edits when the page is invalidated for an
		// unrelated reason, but resync after a successful save changes the data.
		const key = `${user.name}\u0000${user.email}\u0000${user.baseIncome}\u0000${user.monthlyIncomeDay}\u0000${user.timezone}`;
		if (syncedKey === key) return;

		syncedKey = key;
		name = user.name;
		email = user.email;
		baseIncome = String(user.baseIncome);
		monthlyIncomeDay = String(user.monthlyIncomeDay);
		timezone = user.timezone;
	});

	type ProfileUpdateData = {
		name?: string;
		email?: string;
		baseIncome?: number;
		monthlyIncomeDay?: number;
		timezone?: string;
	};
</script>

<div class="mx-auto max-w-3xl space-y-6">
	<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="kicker flex items-center gap-2">
				<span class="h-px w-5 bg-[var(--accent)]" aria-hidden="true"></span>
				{t('Account')}
			</p>
			<h1 class="display-title mt-2">{t('Profile settings')}</h1>
		</div>
		<a href={resolve('/')} class="btn btn-secondary btn-sm w-fit no-underline">
			<AppIcon name={locale === 'ar' ? 'arrow-right' : 'arrow-left'} class="h-3.5 w-3.5" />
			{t('Dashboard')}
		</a>
	</header>

	{#if form?.error && form?.scope !== 'deleteAccount'}
		<div role="alert" class="notice notice-error">
			<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
			<p class="min-w-0">{t(form.error)}</p>
		</div>
	{/if}

	{#if form?.success}
		<div role="status" class="notice notice-success">
			<AppIcon name="check" class="mt-0.5 h-4 w-4 shrink-0" />
			<p>{t('Profile updated successfully.')}</p>
		</div>
	{/if}

	<form
		method="POST"
		action="?/updateProfile"
		{@attach enhance(() => {
			saving = true;
			return async ({ result, update }) => {
				try {
					if (result.type === 'success') {
						const d = result.data as ProfileUpdateData | undefined;
						name = d?.name ?? name;
						email = d?.email ?? email;
						baseIncome = String(d?.baseIncome ?? Number(baseIncome));
						monthlyIncomeDay = String(d?.monthlyIncomeDay ?? Number(monthlyIncomeDay));
						timezone = d?.timezone ?? timezone;
					}
					await update();
				} finally {
					saving = false;
				}
			};
		})}
		class="panel space-y-6"
	>
		<section aria-labelledby="profile-identity-heading" class="space-y-4">
			<div class="flex items-start gap-3 border-b border-[var(--line)] pb-3">
				<span
					class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
				>
					<AppIcon name="profile" class="h-4 w-4" />
				</span>
				<div>
					<p class="kicker" aria-hidden="true">01</p>
					<h2 id="profile-identity-heading" class="section-title text-lg">
						{t('Account details')}
					</h2>
				</div>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="profile-name" class="field-label">{t('Name')}</label>
					<input
						id="profile-name"
						type="text"
						name="name"
						bind:value={name}
						required
						minlength="2"
						maxlength="32"
						autocomplete="name"
						class="field"
					/>
				</div>

				<div>
					<label for="profile-email" class="field-label">{t('Email')}</label>
					<input
						id="profile-email"
						type="email"
						name="email"
						bind:value={email}
						required
						maxlength="254"
						autocomplete="email"
						inputmode="email"
						autocapitalize="none"
						spellcheck="false"
						class="field"
					/>
				</div>
			</div>
		</section>

		<section
			aria-labelledby="profile-income-heading"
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
					<h2 id="profile-income-heading" class="section-title text-lg">
						{t('Income and balance')}
					</h2>
				</div>
			</div>

			<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label for="profile-base-income" class="field-label">
						{t('Base income')}
					</label>
					<input
						id="profile-base-income"
						type="number"
						name="baseIncome"
						bind:value={baseIncome}
						step="0.01"
						min="0"
						max="1000000000"
						required
						inputmode="decimal"
						class="field num"
					/>
				</div>

				<div>
					<label for="profile-income-day" class="field-label">
						{t('Monthly income day (1–31)')}
					</label>
					<input
						id="profile-income-day"
						type="number"
						name="monthlyIncomeDay"
						bind:value={monthlyIncomeDay}
						min="1"
						max="31"
						required
						inputmode="numeric"
						class="field num"
					/>
				</div>
			</div>

			<div>
				<label for="profile-timezone" class="field-label">{t('Timezone')}</label>
				<select id="profile-timezone" name="timezone" bind:value={timezone} required class="field">
					{#each timezones as zone (zone)}
						<option value={zone}>{zone}</option>
					{/each}
				</select>
				<p class="field-hint">
					{t('Your local timezone is used for daily dates, base income, and reports.')}
				</p>
			</div>

			<p class="field-hint border-s-2 border-[var(--line-strong)] ps-3">
				{t('Base income is added automatically each month on the day you choose.')}
			</p>
		</section>

		<div class="flex items-center justify-end border-t border-[var(--line)] pt-5">
			<button
				type="submit"
				disabled={saving}
				aria-busy={saving}
				class="btn btn-primary w-full sm:w-auto"
			>
				<AppIcon name="check" class="h-4 w-4" />
				{t(saving ? 'Saving...' : 'Save changes')}
			</button>
		</div>
	</form>

	<section
		aria-labelledby="profile-danger-heading"
		class="rounded-[18px] border border-[color-mix(in_srgb,var(--expense)_35%,transparent)] bg-[var(--expense-soft)] p-5 sm:p-6"
	>
		<div class="flex items-start gap-3">
			<span
				class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--surface)] text-[var(--expense)]"
			>
				<AppIcon name="alert" class="h-4 w-4" />
			</span>
			<div class="min-w-0">
				<h2 id="profile-danger-heading" class="section-title text-lg" style="color: var(--expense)">
					{t('Danger zone')}
				</h2>
				<p class="mt-2 text-sm leading-relaxed text-[var(--ink-2)]">
					{t(
						'Deleting your account permanently removes your transactions, receipts, budgets, savings goals, recurring schedules, and all active sessions. This cannot be undone.'
					)}
				</p>
			</div>
		</div>

		{#if form?.error && form?.scope === 'deleteAccount'}
			<div role="alert" class="notice notice-error mt-4 bg-[var(--surface)]">
				<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
				<p class="min-w-0">{t(form.error)}</p>
			</div>
		{/if}

		<form
			method="POST"
			action="?/deleteAccount"
			{@attach enhance(() => {
				deleting = true;
				return async ({ update }) => {
					try {
						await update();
					} finally {
						deleting = false;
					}
				};
			})}
			class="mt-5 space-y-4 border-t border-[color-mix(in_srgb,var(--expense)_24%,transparent)] pt-5"
		>
			<div class="max-w-md">
				<label for="delete-account-password" class="field-label">
					{t('Password')}
				</label>
				<input
					id="delete-account-password"
					type="password"
					name="password"
					bind:value={deletePassword}
					required
					maxlength="1024"
					autocomplete="current-password"
					aria-describedby="delete-account-hint"
					aria-invalid={form?.error && form?.scope === 'deleteAccount' ? 'true' : undefined}
					class="field"
				/>
				<p id="delete-account-hint" class="field-hint">
					{t('Enter your password to delete your account.')}
				</p>
			</div>

			<button
				type="submit"
				disabled={deleting}
				aria-busy={deleting}
				class="btn btn-solid-danger w-full sm:w-auto"
			>
				<AppIcon name="trash" class="h-4 w-4" />
				{t(deleting ? 'Deleting…' : 'Delete my account')}
			</button>
		</form>
	</section>
</div>
