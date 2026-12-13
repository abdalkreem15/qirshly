<script lang="ts">
	import { resolve } from '$app/paths';
	import {
		FORECAST_HORIZONS,
		type CashFlowForecast,
		type ForecastOccurrence
	} from '#lib/recurring.js';
	import { getLocalization } from '#lib/i18n.js';

	interface Props {
		forecast: CashFlowForecast;
		horizon: number;
	}

	let { forecast, horizon }: Props = $props();
	const localization = getLocalization();
	const { t, formatCurrency } = localization;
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

	const formatDate = (date: string) => dateFormatter.format(new Date(`${date}T00:00:00Z`));
	const formatMonth = (key: string) => monthFormatter.format(new Date(`${key}-01T00:00:00Z`));
</script>

<section
	id="forecast"
	class="scroll-mt-24 space-y-5 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-6"
>
	<div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
		<div class="min-w-0">
			<h2 class="text-lg font-semibold text-slate-100">{t('Cash flow forecast')}</h2>
			<p class="mt-1 max-w-2xl text-sm leading-relaxed text-slate-400">
				{t('Projected upcoming recurring income and bills for the selected period.')}
			</p>
			<p class="mt-1 text-xs text-slate-500">
				{formatDate(forecast.startDate)} – {formatDate(forecast.endDate)}
			</p>
		</div>

		<nav
			aria-label={t('Forecast period')}
			class="flex shrink-0 flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-950/60 p-1"
		>
			{#each horizonOptions as option (option.days)}
				<a
					href={resolve(`/recurring?forecast=${option.days}`)}
					aria-current={horizon === option.days ? 'page' : undefined}
					class="rounded-lg px-3 py-2 text-xs font-medium transition {horizon === option.days
						? 'bg-indigo-600 text-white'
						: 'text-slate-400 hover:bg-slate-800 hover:text-white'}"
				>
					{t(option.label)}
				</a>
			{/each}
		</nav>
	</div>

	<dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
		<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
			<dt class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
				{t('Expected income')}
			</dt>
			<dd class="mt-1.5 text-lg font-semibold break-words text-emerald-400 tabular-nums">
				+{formatCurrency(forecast.summary.income)}
			</dd>
		</div>

		<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
			<dt class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
				{t('Expected bills')}
			</dt>
			<dd class="mt-1.5 text-lg font-semibold break-words text-rose-400 tabular-nums">
				-{formatCurrency(forecast.summary.expense)}
			</dd>
		</div>

		<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
			<dt class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
				{t('Expected net')}
			</dt>
			<dd
				class="mt-1.5 text-lg font-semibold break-words tabular-nums {forecast.summary.net >= 0
					? 'text-indigo-300'
					: 'text-rose-400'}"
			>
				{forecast.summary.net < 0 ? '-' : ''}{formatCurrency(Math.abs(forecast.summary.net))}
			</dd>
		</div>

		<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
			<dt class="text-[11px] font-medium tracking-wide text-slate-400 uppercase">
				{t('Upcoming occurrences')}
			</dt>
			<dd class="mt-1.5 text-lg font-semibold text-slate-200 tabular-nums">
				{forecast.summary.count}
			</dd>
		</div>
	</dl>

	{#if forecast.occurrences.length === 0}
		<div
			class="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/40 px-4 py-8 text-center"
		>
			<p class="text-sm font-medium text-slate-300">
				{t('No recurring income or bills fall within this period.')}
			</p>
			<p class="mt-1 text-xs text-slate-500">
				{t('Add an active recurring schedule or choose a longer period.')}
			</p>
		</div>
	{:else}
		<div class="space-y-5">
			{#each forecast.months as month (month.key)}
				<div class="space-y-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h3 class="text-sm font-semibold text-slate-200">{formatMonth(month.key)}</h3>
						<p class="text-xs text-slate-400 tabular-nums">
							<span class="text-emerald-400">+{formatCurrency(month.income)}</span>
							<span class="mx-1 text-slate-600">·</span>
							<span class="text-rose-400">-{formatCurrency(month.expense)}</span>
						</p>
					</div>

					<div class="divide-y divide-slate-800 overflow-hidden rounded-xl border border-slate-800">
						{#each month.occurrences as occurrence (`${occurrence.ruleId}-${occurrence.date}`)}
							<div
								class="flex flex-col gap-2 bg-slate-950/50 p-3 sm:flex-row sm:items-center sm:justify-between"
							>
								<div class="flex min-w-0 items-center gap-3">
									<span
										class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl {occurrence.type ===
										'income'
											? 'bg-emerald-500/10 text-emerald-400'
											: 'bg-rose-500/10 text-rose-400'}"
									>
										{occurrence.type === 'income' ? '+' : '-'}
									</span>

									<div class="min-w-0">
										<p class="truncate text-sm font-medium text-slate-100">
											{occurrence.title}
										</p>
										<p class="truncate text-xs text-slate-400">
											{formatDate(occurrence.date)} · {t(occurrence.category)} · {frequencyLabel(
												occurrence.frequency
											)}
										</p>
									</div>
								</div>

								<span
									class="shrink-0 text-sm font-semibold tabular-nums {occurrence.type === 'income'
										? 'text-emerald-400'
										: 'text-rose-400'}"
								>
									{occurrence.type === 'income' ? '+' : '-'}{formatCurrency(occurrence.amount)}
								</span>
							</div>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<p class="text-xs leading-relaxed text-slate-500">
		{t(
			'Based on active recurring schedules. Past due occurrences are confirmed separately in your schedules below and are not included until they are recorded.'
		)}
	</p>
</section>
