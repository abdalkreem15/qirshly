<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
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
	const { t } = getLocalization();

	let name = $state('');
	let email = $state('');
	let baseIncome = $state('');
	let monthlyIncomeDay = $state('');
	let timezone = $state('');
	let deletePassword = $state('');
	let syncedKey = $state<string | null>(null);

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

<div class="mx-auto max-w-2xl">
	<div class="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<p class="mb-1 text-xs font-semibold tracking-[0.18em] text-indigo-400 uppercase">
				{t('Account')}
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-white">{t('Profile settings')}</h1>
		</div>
		<a
			href={resolve('/')}
			class="rounded-lg px-3 py-2 text-sm text-slate-400 transition hover:bg-slate-800 hover:text-white"
		>
			{t('← Dashboard')}
		</a>
	</div>

	{#if form?.error && form?.scope !== 'deleteAccount'}
		<div
			role="alert"
			class="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
		>
			{t(form.error)}
		</div>
	{/if}

	{#if form?.success}
		<div
			role="status"
			class="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
		>
			{t('Profile updated successfully.')}
		</div>
	{/if}

	<form
		method="POST"
		action="?/updateProfile"
		use:enhance={() => {
			return async ({ result, update }) => {
				if (result.type === 'success') {
					const d = result.data as ProfileUpdateData | undefined;
					name = d?.name ?? name;
					email = d?.email ?? email;
					baseIncome = String(d?.baseIncome ?? Number(baseIncome));
					monthlyIncomeDay = String(d?.monthlyIncomeDay ?? Number(monthlyIncomeDay));
					timezone = d?.timezone ?? timezone;
				}
				await update();
			};
		}}
		class="space-y-5 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6"
	>
		<div>
			<label for="profile-name" class="mb-1 block text-sm text-slate-300">{t('Name')}</label>
			<input
				id="profile-name"
				type="text"
				name="name"
				bind:value={name}
				required
				minlength="2"
				maxlength="32"
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</div>

		<div>
			<label for="profile-email" class="mb-1 block text-sm text-slate-300">{t('Email')}</label>
			<input
				id="profile-email"
				type="email"
				name="email"
				bind:value={email}
				required
				maxlength="254"
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</div>

		<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
			<div>
				<label for="profile-base-income" class="mb-1 block text-sm text-slate-300">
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
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</div>

			<div>
				<label for="profile-income-day" class="mb-1 block text-sm text-slate-300">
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
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</div>
		</div>

		<div>
			<label for="profile-timezone" class="mb-1 block text-sm text-slate-300">
				{t('Timezone')}
			</label>
			<select
				id="profile-timezone"
				name="timezone"
				bind:value={timezone}
				required
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			>
				{#each timezones as zone (zone)}
					<option value={zone}>{zone}</option>
				{/each}
			</select>
			<p class="mt-1 text-xs leading-relaxed text-slate-500">
				{t('Your local timezone is used for daily dates, base income, and reports.')}
			</p>
		</div>

		<p class="text-xs leading-relaxed text-slate-500">
			{t('Base income is added automatically each month on the day you choose.')}
		</p>

		<button
			type="submit"
			class="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
		>
			{t('Save changes')}
		</button>
	</form>

	<section class="mt-6 rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 sm:p-6">
		<h2 class="text-lg font-semibold text-rose-300">{t('Danger zone')}</h2>
		<p class="mt-2 text-sm leading-relaxed text-slate-400">
			{t(
				'Deleting your account permanently removes your transactions, receipts, budgets, savings goals, recurring schedules, and all active sessions. This cannot be undone.'
			)}
		</p>

		{#if form?.error && form?.scope === 'deleteAccount'}
			<div
				role="alert"
				class="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
			>
				{t(form.error)}
			</div>
		{/if}

		<form
			method="POST"
			action="?/deleteAccount"
			use:enhance={({ cancel }) => {
				if (!confirm(t('Are you sure you want to delete your account? This cannot be undone.'))) {
					cancel();
				}
			}}
			class="mt-4 space-y-3"
		>
			<div>
				<label for="delete-account-password" class="mb-1 block text-sm text-slate-300">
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
					class="w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-slate-100 transition focus:border-rose-500 focus:ring-3 focus:ring-rose-500/10 focus:outline-none"
				/>
			</div>

			<button
				type="submit"
				class="w-full cursor-pointer rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500"
			>
				{t('Delete my account')}
			</button>
		</form>
	</section>
</div>
