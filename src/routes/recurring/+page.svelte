<script lang="ts">
	import { enhance } from '$app/forms';
	import CashFlowForecast from '#lib/components/CashFlowForecast.svelte';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import { getLocalization } from '#lib/i18n.js';
	import type { CashFlowForecast as CashFlowForecastData } from '#lib/recurring.js';
	import type { RecurringTransaction } from '#lib/server/db/schema.js';

	interface PageData {
		rules: RecurringTransaction[];
		categories: string[];
		today: string;
		forecastHorizon: number;
		forecast: CashFlowForecastData;
	}

	interface ActionFormResult {
		error?: string;
		success?: boolean;
	}

	let { data, form }: { data: PageData; form: ActionFormResult | null } = $props();
	const localization = getLocalization();
	const { t, formatCurrency } = localization;
	// Keep locale reactive so date formatters update without a reload.
	let locale = $derived(localization.locale);
	let category = $state('General');
	let creatingCategory = $state(false);
	let newCategory = $state('');
	let categories = $derived([...data.categories].sort((a, b) => a.localeCompare(b)));
	let dateFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			dateStyle: 'medium',
			timeZone: 'UTC'
		})
	);

	const formatDate = (date: string) => dateFormatter.format(new Date(`${date}T00:00:00Z`));
	const formatFrequency = (frequency: RecurringTransaction['frequency']) =>
		t(frequency === 'weekly' ? 'Weekly' : frequency === 'monthly' ? 'Monthly' : 'Yearly');

	function resetRecurringForm() {
		category = 'General';
		creatingCategory = false;
		newCategory = '';
	}
</script>

<div class="space-y-6">
	<header>
		<p
			class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-indigo-300 uppercase"
		>
			<span class="h-px w-5 bg-indigo-400"></span>
			{t('Recurring transactions')}
		</p>
		<h1 class="text-3xl font-bold tracking-tight text-white sm:text-[40px] sm:leading-tight">
			{t('Recurring transactions')}
		</h1>
		<p class="mt-2 max-w-2xl text-sm text-slate-400">
			{t('Due recurring transactions are only added after you confirm each occurrence.')}
		</p>
	</header>

	{#if form?.error}
		<div
			role="alert"
			class="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
		>
			{t(form.error)}
		</div>
	{:else if form?.success}
		<div
			role="status"
			class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
		>
			{t('Recurring transaction updated.')}
		</div>
	{/if}

	<CashFlowForecast forecast={data.forecast} horizon={data.forecastHorizon} />

	<section class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6">
		<h2 class="mb-5 text-lg font-semibold text-slate-100">{t('Add recurring transaction')}</h2>
		<form
			method="POST"
			action="?/addRecurring"
			use:enhance={() =>
				async ({ result, update }) => {
					await update();
					if (result.type === 'success') resetRecurringForm();
				}}
			class="grid gap-4 sm:grid-cols-2"
		>
			<label class="block text-sm text-slate-300">
				{t('Title')}
				<input
					type="text"
					name="title"
					required
					maxlength="120"
					placeholder={t('e.g. Groceries or Freelance')}
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</label>

			<label class="block text-sm text-slate-300">
				{t('Amount')}
				<input
					type="number"
					name="amount"
					min="0.01"
					max="1000000000"
					step="0.01"
					required
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</label>

			<label class="block text-sm text-slate-300">
				{t('Type')}
				<select
					name="type"
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				>
					<option value="expense">{t('Expense')}</option>
					<option value="income">{t('Income')}</option>
				</select>
			</label>

			<label class="block text-sm text-slate-300">
				{t('Frequency')}
				<select
					name="frequency"
					required
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				>
					<option value="weekly">{t('Weekly')}</option>
					<option value="monthly" selected>{t('Monthly')}</option>
					<option value="yearly">{t('Yearly')}</option>
				</select>
			</label>

			<div>
				<CategoryField {categories} bind:category bind:creatingCategory bind:newCategory />
			</div>

			<label class="block text-sm text-slate-300">
				{t('Starts on')}
				<input
					type="date"
					name="startDate"
					value={data.today}
					required
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</label>

			<label class="block text-sm text-slate-300">
				{t('Ends on (optional)')}
				<input
					type="date"
					name="endDate"
					class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
				/>
			</label>

			<div class="sm:col-span-2">
				<button
					type="submit"
					class="w-full cursor-pointer rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 sm:w-auto"
				>
					{t('Create schedule')}
				</button>
			</div>
		</form>
	</section>

	<section class="space-y-4">
		<div class="flex items-center justify-between gap-3">
			<h2 class="text-lg font-semibold text-slate-100">{t('Your schedules')}</h2>
			<span class="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-400">
				{data.rules.length}
			</span>
		</div>

		{#if data.rules.length === 0}
			<div class="rounded-2xl border border-slate-800/90 bg-slate-900/70 px-5 py-10 text-center">
				<p class="text-sm text-slate-400">{t('No recurring transactions yet.')}</p>
			</div>
		{:else}
			<div class="space-y-3">
				{#each data.rules as rule (rule.id)}
					{@const completed = rule.endDate !== null && rule.nextDate > rule.endDate}
					{@const due = rule.isActive && rule.nextDate <= data.today}
					<article
						class="flex flex-col gap-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
					>
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<h3 class="font-semibold text-slate-100">{rule.title}</h3>
								<span
									class="rounded-full px-2.5 py-1 text-xs {completed
										? 'bg-slate-800 text-slate-400'
										: due
											? 'bg-amber-500/10 text-amber-300'
											: rule.isActive
												? 'bg-emerald-500/10 text-emerald-300'
												: 'bg-slate-800 text-slate-400'}"
								>
									{completed
										? t('Completed')
										: due
											? t('Due for confirmation')
											: rule.isActive
												? t('Upcoming')
												: t('Paused')}
								</span>
							</div>
							<p class="mt-1 text-sm break-words text-slate-400">
								{t(rule.type === 'income' ? 'Income' : 'Expense')} · {t(rule.category)} · {formatFrequency(
									rule.frequency
								)}
							</p>
							<p class="mt-1 text-sm font-medium break-words text-slate-200 tabular-nums">
								{formatCurrency(rule.amount)} · {t('Next occurrence')}: {formatDate(rule.nextDate)}
							</p>
						</div>

						<div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end">
							{#if due}
								<form method="POST" action="?/recordOccurrence" use:enhance>
									<input type="hidden" name="id" value={rule.id} />
									<input type="hidden" name="scheduledDate" value={rule.nextDate} />
									<button
										type="submit"
										class="min-h-10 w-full cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 sm:min-h-0 sm:w-auto"
									>
										{t('Record transaction')}
									</button>
								</form>
							{/if}

							{#if !completed}
								<form method="POST" action="?/setRecurringStatus" use:enhance>
									<input type="hidden" name="id" value={rule.id} />
									<input type="hidden" name="active" value={rule.isActive ? 'false' : 'true'} />
									<button
										type="submit"
										class="min-h-10 w-full cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:border-indigo-500/50 hover:text-white sm:min-h-0 sm:w-auto"
									>
										{t(rule.isActive ? 'Pause' : 'Resume')}
									</button>
								</form>
							{/if}

							<form
								method="POST"
								action="?/deleteRecurring"
								use:enhance
								class="col-span-2 sm:col-auto"
							>
								<input type="hidden" name="id" value={rule.id} />
								<button
									type="submit"
									class="min-h-10 w-full cursor-pointer rounded-lg border border-rose-500/30 px-3 py-2 text-sm text-rose-300 transition hover:bg-rose-500/10 sm:min-h-0 sm:w-auto"
								>
									{t('Delete schedule')}
								</button>
							</form>
						</div>
					</article>
				{/each}
			</div>
		{/if}
	</section>
</div>
