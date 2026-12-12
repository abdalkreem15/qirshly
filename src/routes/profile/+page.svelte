<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { getLocalization } from '#lib/i18n.js';

	interface ActionFormResult {
		error?: string;
		success?: boolean;
		name?: string;
		email?: string;
		baseIncome?: number;
		monthlyIncomeDay?: number;
	}

	interface User {
		name: string;
		email: string;
		baseIncome: number;
		monthlyIncomeDay: number;
	}

	let { data, form }: { data: { user: User }; form: ActionFormResult | null } = $props();
	const { t } = getLocalization();

	let name = $state('');
	let email = $state('');
	let baseIncome = $state('');
	let monthlyIncomeDay = $state('');

	$effect(() => {
		name = data.user.name;
		email = data.user.email;
		baseIncome = String(data.user.baseIncome);
		monthlyIncomeDay = String(data.user.monthlyIncomeDay);
	});

	type ProfileUpdateData = {
		name?: string;
		email?: string;
		baseIncome?: number;
		monthlyIncomeDay?: number;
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

	{#if form?.error}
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
</div>
