<script lang="ts">
	import { enhance } from '$app/forms';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import CashFlowForecast from '#lib/components/CashFlowForecast.svelte';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import Money from '#lib/components/Money.svelte';
	import { getLocalization } from '#lib/i18n.js';
	import { transactionArrow, type IconName } from '#lib/icons.js';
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
	const { t } = localization;
	// Keep locale reactive so date formatters update without a reload.
	let locale = $derived(localization.locale);
	let category = $state('General');
	let creatingCategory = $state(false);
	let newCategory = $state('');
	let createOpen = $state(false);
	let confirmingDeleteId = $state<string | null>(null);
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

	let ruleRows = $derived(
		data.rules.map((rule) => {
			const completed = rule.endDate !== null && rule.nextDate > rule.endDate;
			const due = !completed && rule.isActive && rule.nextDate <= data.today;
			const statusLabel = completed
				? 'Completed'
				: due
					? 'Due for confirmation'
					: rule.isActive
						? 'Upcoming'
						: 'Paused';
			const statusBadge = completed
				? 'badge-neutral'
				: due
					? 'badge-warning'
					: rule.isActive
						? 'badge-income'
						: 'badge-neutral';
			const statusIcon: IconName = completed
				? 'check'
				: due
					? 'alert'
					: rule.isActive
						? 'clock'
						: 'minus';

			return {
				...rule,
				completed,
				due,
				statusLabel,
				statusBadge,
				statusIcon
			};
		})
	);

	let dueCount = $derived(ruleRows.filter((rule) => rule.due).length);

	function resetRecurringForm() {
		category = 'General';
		creatingCategory = false;
		newCategory = '';
		createOpen = false;
	}
</script>

<div class="space-y-4 sm:space-y-5">
	<header>
		<p class="kicker flex items-center gap-2">
			<span class="h-px w-5 bg-[var(--accent)]" aria-hidden="true"></span>
			{t('Your schedules')}
		</p>
		<h1 class="display-title mt-2">{t('Recurring transactions')}</h1>
		<p class="lede mt-2">
			{t('Due recurring transactions are only added after you confirm each occurrence.')}
		</p>
	</header>

	{#if form?.error}
		<div role="alert" class="notice notice-error">
			<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
			<p>{t(form.error)}</p>
		</div>
	{:else if form?.success}
		<div role="status" class="notice notice-success">
			<AppIcon name="check" class="mt-0.5 h-4 w-4 shrink-0" />
			<p>{t('Recurring transaction updated.')}</p>
		</div>
	{/if}

	<div class="recurring-layout">
		<div class="recurring-main">
			<section class="panel">
				<details bind:open={createOpen} class="group">
					<summary
						class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg [&::-webkit-details-marker]:hidden"
					>
						<span class="flex min-w-0 items-center gap-2.5">
							<span
								class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
							>
								<AppIcon name="plus" class="h-4 w-4" />
							</span>
							<span class="min-w-0">
								<span class="section-title block text-xl">{t('Add recurring transaction')}</span>
								<span class="mt-0.5 block text-xs text-[var(--muted)]">
									{t('Create a schedule for bills or income that repeat.')}
								</span>
							</span>
						</span>
						<AppIcon
							name="chevron-down"
							class="h-4 w-4 shrink-0 text-[var(--muted)] transition-transform group-open:rotate-180"
						/>
					</summary>

					<form
						method="POST"
						action="?/addRecurring"
						{@attach enhance(() => async ({ result, update }) => {
							await update();
							if (result.type === 'success') resetRecurringForm();
						})}
						class="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--line)] pt-5 min-[480px]:grid-cols-2"
					>
						<label class="block min-[480px]:col-span-2">
							<span class="field-label">{t('Title')}</span>
							<input
								type="text"
								name="title"
								required
								maxlength="120"
								placeholder={t('e.g. Groceries or Freelance')}
								class="field"
							/>
						</label>

						<label class="block">
							<span class="field-label">{t('Amount')}</span>
							<input
								type="number"
								name="amount"
								min="0.01"
								max="1000000000"
								step="0.01"
								required
								inputmode="decimal"
								placeholder="0.00"
								class="field num"
							/>
						</label>

						<label class="block">
							<span class="field-label">{t('Type')}</span>
							<select name="type" class="field">
								<option value="expense">{t('Expense')}</option>
								<option value="income">{t('Income')}</option>
							</select>
						</label>

						<label class="block">
							<span class="field-label">{t('Frequency')}</span>
							<select name="frequency" required class="field">
								<option value="weekly">{t('Weekly')}</option>
								<option value="monthly" selected>{t('Monthly')}</option>
								<option value="yearly">{t('Yearly')}</option>
							</select>
						</label>

						<div>
							<CategoryField {categories} bind:category bind:creatingCategory bind:newCategory />
						</div>

						<label class="block">
							<span class="field-label">{t('Starts on')}</span>
							<input type="date" name="startDate" value={data.today} required class="field" />
						</label>

						<label class="block">
							<span class="field-label">{t('Ends on (optional)')}</span>
							<input type="date" name="endDate" class="field" />
						</label>

						<div class="min-[480px]:col-span-2">
							<button type="submit" class="btn btn-primary w-full min-[480px]:w-auto">
								<AppIcon name="plus" class="h-4 w-4" />
								{t('Create schedule')}
							</button>
						</div>
					</form>
				</details>
			</section>

			<section class="space-y-3.5 sm:space-y-4">
				<div class="flex flex-wrap items-center gap-2.5">
					<h2 class="section-title text-xl">{t('Your schedules')}</h2>
					<span class="count-badge">{data.rules.length}</span>
					{#if dueCount > 0}
						<span class="badge badge-warning">
							<AppIcon name="alert" class="h-3 w-3" />
							{t('{{count}} due', { count: dueCount })}
						</span>
					{/if}
				</div>

				{#if ruleRows.length === 0}
					<div
						class="flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[var(--line)] bg-[var(--surface)] px-5 py-10 text-center"
					>
						<span
							class="mb-3 grid h-10 w-10 place-items-center rounded-full bg-[var(--inset)] text-[var(--muted)]"
						>
							<AppIcon name="repeat" class="h-4 w-4" />
						</span>
						<p class="text-sm text-[var(--muted)]">{t('No recurring transactions yet.')}</p>
					</div>
				{:else}
					<div class="schedule-list space-y-3">
						{#each ruleRows as rule (rule.id)}
							<article
								class="schedule-card {rule.due ? 'is-due' : ''} {rule.completed
									? 'is-completed'
									: ''}"
							>
								<div class="flex items-start gap-3">
									<span
										class="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl {rule.type ===
										'income'
											? 'bg-[var(--income-soft)] text-[var(--income)]'
											: 'bg-[var(--expense-soft)] text-[var(--expense)]'}"
										aria-hidden="true"
									>
										<AppIcon name={transactionArrow(rule.type)} class="h-4 w-4" />
									</span>

									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-start justify-between gap-x-2 gap-y-1.5">
											<h3 class="min-w-0 text-base font-semibold break-words text-[var(--ink)]">
												{rule.title}
											</h3>
											<span class="badge {rule.statusBadge}">
												<AppIcon name={rule.statusIcon} class="h-3 w-3" />
												{t(rule.statusLabel)}
											</span>
										</div>

										<p class="mt-1 text-xs leading-relaxed break-words text-[var(--muted)]">
											{t(rule.type === 'income' ? 'Income' : 'Expense')} · {t(rule.category)} · {formatFrequency(
												rule.frequency
											)}
										</p>
									</div>
								</div>

								<div class="mt-3.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1.5">
									<Money
										amount={rule.amount}
										sign={rule.type === 'income' ? 'income' : 'expense'}
										class="text-lg font-semibold {rule.type === 'income'
											? 'text-[var(--income)]'
											: 'text-[var(--expense)]'}"
									/>
									<span class="text-xs text-[var(--muted)]">
										{t('Next occurrence')}:
										<span class="font-medium text-[var(--ink-2)] tabular-nums">
											{formatDate(rule.nextDate)}
										</span>
									</span>
								</div>

								<div
									class="mt-4 flex flex-col gap-2 border-t border-[var(--line)] pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end"
								>
									{#if rule.due}
										<form
											method="POST"
											action="?/recordOccurrence"
											{@attach enhance()}
											class="w-full sm:w-auto"
										>
											<input type="hidden" name="id" value={rule.id} />
											<input type="hidden" name="scheduledDate" value={rule.nextDate} />
											<button type="submit" class="btn btn-primary w-full sm:w-auto">
												<AppIcon name="check" class="h-4 w-4" />
												{t('Record transaction')}
											</button>
										</form>
									{/if}

									<div
										class="{rule.completed
											? 'flex'
											: 'grid grid-cols-2'} w-full gap-2 sm:flex sm:w-auto sm:flex-wrap"
									>
										{#if !rule.completed}
											<form method="POST" action="?/setRecurringStatus" {@attach enhance()}>
												<input type="hidden" name="id" value={rule.id} />
												<input
													type="hidden"
													name="active"
													value={rule.isActive ? 'false' : 'true'}
												/>
												<button type="submit" class="btn btn-secondary w-full sm:w-auto">
													{t(rule.isActive ? 'Pause' : 'Resume')}
												</button>
											</form>
										{/if}

										{#if confirmingDeleteId !== rule.id}
											<button
												type="button"
												class="btn btn-danger w-full sm:w-auto"
												onclick={() => (confirmingDeleteId = rule.id)}
											>
												<AppIcon name="trash" class="h-4 w-4" />
												<span class="sm:hidden">{t('Delete')}</span>
												<span class="hidden sm:inline">{t('Delete schedule')}</span>
											</button>
										{/if}
									</div>
								</div>

								{#if confirmingDeleteId === rule.id}
									<div
										class="mt-3.5 rounded-xl border border-[color-mix(in_srgb,var(--expense)_28%,transparent)] bg-[var(--expense-soft)] p-3.5"
									>
										<p class="text-sm font-semibold text-[var(--expense)]">
											{t('Delete this schedule?')}
										</p>
										<p class="mt-1 text-xs leading-relaxed text-[var(--expense)]">
											{t('Future occurrences will stop. Transactions already recorded are kept.')}
										</p>
										<div class="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
											<button
												type="button"
												class="btn btn-secondary btn-sm"
												onclick={() => (confirmingDeleteId = null)}
											>
												{t('Keep')}
											</button>
											<form
												method="POST"
												action="?/deleteRecurring"
												{@attach enhance(() => {
													return async ({ result, update }) => {
														if (result.type === 'success') confirmingDeleteId = null;
														await update();
													};
												})}
											>
												<input type="hidden" name="id" value={rule.id} />
												<button type="submit" class="btn btn-solid-danger btn-sm">
													<span class="sm:hidden">{t('Delete')}</span>
													<span class="hidden sm:inline">{t('Delete schedule')}</span>
												</button>
											</form>
										</div>
									</div>
								{/if}
							</article>
						{/each}
					</div>
				{/if}
			</section>
		</div>

		<aside class="recurring-aside">
			<CashFlowForecast forecast={data.forecast} horizon={data.forecastHorizon} />
		</aside>
	</div>
</div>
