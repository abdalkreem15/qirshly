<script lang="ts">
	import { resolve } from '$app/paths';
	import {
		FORECAST_HORIZONS,
		type CashFlowForecast,
		type ForecastOccurrence
	} from '#lib/recurring.js';
	import { transactionArrow } from '#lib/icons.js';
	import { getLocalization } from '#lib/i18n.js';
	import AppIcon from './AppIcon.svelte';
	import Money from './Money.svelte';

	interface Props {
		forecast: CashFlowForecast;
		horizon: number;
	}

	let { forecast, horizon }: Props = $props();
	const localization = getLocalization();
	const { t } = localization;
	// Keep locale reactive so date formatters update without a reload.
	let locale = $derived(localization.locale);

	const horizonLabels: Record<number, string> = {
		30: 'Next 30 days',
		90: 'Next 90 days',
		365: 'Next 12 months'
	};

	const horizonOptions = FORECAST_HORIZONS.map((days) => ({
		days,
		label: horizonLabels[days] ?? String(days)
	}));

	const frequencyLabel = (frequency: ForecastOccurrence['frequency']) =>
		t(frequency === 'weekly' ? 'Weekly' : frequency === 'monthly' ? 'Monthly' : 'Yearly');

	let dateFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			timeZone: 'UTC'
		})
	);
	let monthFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC'
		})
	);
	let countFormatter = $derived(
		new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { useGrouping: true })
	);

	const formatDate = (date: string) => dateFormatter.format(new Date(`${date}T00:00:00Z`));
	const formatMonth = (key: string) => monthFormatter.format(new Date(`${key}-01T00:00:00Z`));
</script>

<section id="forecast" class="panel scroll-mt-24 space-y-4 sm:space-y-5">
	<div class="space-y-4">
		<div class="flex min-w-0 items-start gap-2.5">
			<span
				class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
			>
				<AppIcon name="calendar" class="h-4 w-4" />
			</span>
			<div class="min-w-0">
				<h2 class="section-title text-xl">{t('Cash flow forecast')}</h2>
				<p class="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
					{t('Projected upcoming recurring income and bills for the selected period.')}
				</p>
				<p class="mt-1 text-xs text-[var(--muted)] tabular-nums">
					{formatDate(forecast.startDate)} – {formatDate(forecast.endDate)}
				</p>
			</div>
		</div>

		<nav
			aria-label={t('Forecast period')}
			class="grid w-full grid-cols-3 gap-1 rounded-xl border border-[var(--line)] bg-[var(--inset)] p-1"
		>
			{#each horizonOptions as option (option.days)}
				<a
					href={resolve(`/recurring?forecast=${option.days}`)}
					aria-current={horizon === option.days ? 'page' : undefined}
					class="flex min-h-11 items-center justify-center rounded-lg px-1.5 py-1 text-center text-[0.68rem] leading-tight font-medium transition-all sm:px-2 sm:text-xs {horizon ===
					option.days
						? 'bg-[image:var(--primary-gradient)] text-[var(--on-primary)] shadow-[var(--glow-primary-soft)]'
						: 'text-[var(--ink-2)] hover:bg-[var(--surface)] hover:text-[var(--ink)]'}"
				>
					{t(option.label)}
				</a>
			{/each}
		</nav>
	</div>

	<dl
		class="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--line)]"
	>
		<div class="min-w-0 bg-[var(--raised)] p-3 sm:p-3.5">
			<dt class="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
				<span class="h-0.5 w-3 shrink-0 rounded-full bg-[var(--income)]" aria-hidden="true"></span>
				{t('Expected income')}
			</dt>
			<dd class="forecast-stat-value mt-1.5 overflow-hidden font-semibold text-[var(--income)]">
				<Money amount={forecast.summary.income} sign="income" />
			</dd>
		</div>

		<div class="min-w-0 bg-[var(--raised)] p-3 sm:p-3.5">
			<dt class="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
				<span class="h-0.5 w-3 shrink-0 rounded-full bg-[var(--expense)]" aria-hidden="true"></span>
				{t('Expected bills')}
			</dt>
			<dd class="forecast-stat-value mt-1.5 overflow-hidden font-semibold text-[var(--expense)]">
				<Money amount={forecast.summary.expense} sign="expense" />
			</dd>
		</div>

		<div class="min-w-0 bg-[var(--raised)] p-3 sm:p-3.5">
			<dt class="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
				<span
					class="h-0.5 w-3 shrink-0 rounded-full {forecast.summary.net < 0
						? 'bg-[var(--expense)]'
						: 'bg-[var(--primary)]'}"
					aria-hidden="true"
				></span>
				{t('Expected net')}
			</dt>
			<dd
				class="forecast-stat-value mt-1.5 overflow-hidden font-semibold {forecast.summary.net < 0
					? 'text-[var(--expense)]'
					: 'text-[var(--primary)]'}"
			>
				<Money amount={forecast.summary.net} sign="signed" />
			</dd>
		</div>

		<div class="min-w-0 bg-[var(--raised)] p-3 sm:p-3.5">
			<dt class="flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
				<AppIcon name="repeat" class="h-3.5 w-3.5 shrink-0" />
				{t('Upcoming occurrences')}
			</dt>
			<dd
				class="forecast-stat-value mt-1.5 overflow-hidden font-semibold text-[var(--ink)] tabular-nums"
			>
				{countFormatter.format(forecast.summary.count)}
			</dd>
		</div>
	</dl>

	{#if forecast.occurrences.length === 0}
		<div
			class="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--inset)] px-4 py-8 text-center"
		>
			<span
				class="mb-2.5 grid h-9 w-9 place-items-center rounded-full bg-[var(--surface)] text-[var(--muted)]"
			>
				<AppIcon name="calendar" class="h-4 w-4" />
			</span>
			<p class="text-sm font-medium text-[var(--ink-2)]">
				{t('No recurring income or bills fall within this period.')}
			</p>
			<p class="mt-1 text-xs leading-relaxed text-[var(--muted)]">
				{t('Add an active recurring schedule or choose a longer period.')}
			</p>
		</div>
	{:else}
		<div class="space-y-5">
			{#each forecast.months as month (month.key)}
				<div class="space-y-2">
					<div
						class="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--line)] pb-2"
					>
						<h3 class="text-sm font-semibold text-[var(--ink)]">{formatMonth(month.key)}</h3>
						<p class="flex flex-wrap items-center gap-x-2 text-xs">
							<Money amount={month.income} sign="income" class="font-medium text-[var(--income)]" />
							<span class="text-[var(--muted)]" aria-hidden="true">·</span>
							<Money
								amount={month.expense}
								sign="expense"
								class="font-medium text-[var(--expense)]"
							/>
						</p>
					</div>

					<ul
						class="divide-y divide-[var(--line)] overflow-hidden rounded-xl border border-[var(--line)]"
					>
						{#each month.occurrences as occurrence (`${occurrence.ruleId}-${occurrence.date}`)}
							<li class="bg-[var(--raised)] p-3.5">
								<div class="flex min-w-0 items-start gap-3">
									<span
										class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg {occurrence.type ===
										'income'
											? 'bg-[var(--income-soft)] text-[var(--income)]'
											: 'bg-[var(--expense-soft)] text-[var(--expense)]'}"
										aria-hidden="true"
									>
										<AppIcon name={transactionArrow(occurrence.type)} class="h-3.5 w-3.5" />
									</span>

									<div class="min-w-0 flex-1">
										<p class="text-sm font-medium break-words text-[var(--ink)]">
											{occurrence.title}
										</p>
										<p class="mt-0.5 text-xs leading-relaxed break-words text-[var(--muted)]">
											{formatDate(occurrence.date)} · {t(occurrence.category)} · {frequencyLabel(
												occurrence.frequency
											)}
										</p>
										<Money
											amount={occurrence.amount}
											sign={occurrence.type === 'income' ? 'income' : 'expense'}
											class="mt-1.5 text-sm font-semibold {occurrence.type === 'income'
												? 'text-[var(--income)]'
												: 'text-[var(--expense)]'}"
										/>
									</div>
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	{/if}

	<p class="text-xs leading-relaxed text-[var(--muted)]">
		{t(
			'Based on active recurring schedules. Past due occurrences are confirmed separately in your schedules below and are not included until they are recorded.'
		)}
	</p>
</section>
