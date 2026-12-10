<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Transaction } from '#lib/server/db/schema.js';
	import { getLocalization } from '#lib/i18n.js';

	interface CategoryTotal {
		category: string;
		amount: number;
	}

	interface TrendPoint {
		key: string;
		income: number;
		expense: number;
	}

	interface ReportData {
		period: 'week' | 'month' | 'year';
		month: string;
		year: string;
		week: string;
		weekStart: string;
		weekEnd: string;
		summary: {
			income: number;
			expense: number;
			net: number;
		};
		categories: CategoryTotal[];
		trend: TrendPoint[];
		transactions: Transaction[];
		page: number;
		pageCount: number;
		totalTransactions: number;
	}

	let { data }: { data: ReportData } = $props();
	const localization = getLocalization();
	const { t, formatCurrency } = localization;
	let locale = $derived(localization.locale);

	let maxTrend = $derived(
		Math.max(1, ...data.trend.flatMap((point) => [point.income, point.expense]))
	);
	let hasTrendData = $derived(data.trend.some((point) => point.income > 0 || point.expense > 0));

	let monthFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			month: 'long',
			year: 'numeric',
			timeZone: 'UTC'
		})
	);
	let trendFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			month: 'short',
			timeZone: 'UTC'
		})
	);
	let dailyTrendFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			weekday: 'short',
			day: 'numeric',
			timeZone: 'UTC'
		})
	);
	let weekDateFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			month: 'short',
			day: 'numeric',
			year: 'numeric',
			timeZone: 'UTC'
		})
	);
	let transactionDateFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			dateStyle: 'medium',
			timeZone: 'UTC'
		})
	);
	let yearFormatter = $derived(
		new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { useGrouping: false })
	);

	let reportTitle = $derived(
		data.period === 'week'
			? `${weekDateFormatter.format(new Date(`${data.weekStart}T00:00:00Z`))} – ${weekDateFormatter.format(
					new Date(`${data.weekEnd}T00:00:00Z`)
				)}`
			: data.period === 'month'
				? monthFormatter.format(new Date(`${data.month}-01T00:00:00Z`))
				: yearFormatter.format(Number(data.year))
	);
	const formatTrendLabel = (key: string) =>
		data.period === 'week'
			? dailyTrendFormatter.format(new Date(`${key}T00:00:00Z`))
			: trendFormatter.format(new Date(`${key}-01T00:00:00Z`));
	const formatTransactionDate = (date: string) =>
		transactionDateFormatter.format(new Date(`${date}T00:00:00Z`));

	const reportHref = (page: number) => {
		const params = [`period=${data.period}`];
		if (data.period === 'week') params.push(`week=${encodeURIComponent(data.week)}`);
		else if (data.period === 'month') params.push(`month=${encodeURIComponent(data.month)}`);
		else params.push(`year=${encodeURIComponent(data.year)}`);
		params.push(`page=${page}`);
		return resolve(`/reports?${params.join('&')}`);
	};
</script>

<div class="space-y-6">
	<header class="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
		<div>
			<p
				class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-indigo-300 uppercase"
			>
				<span class="h-px w-5 bg-indigo-400"></span>
				{t('Financial reports')}
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-white sm:text-[40px] sm:leading-tight">
				{reportTitle}
			</h1>
		</div>

		<div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
			<div
				class="flex w-full items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-1 sm:w-auto"
			>
				<a
					href={resolve(`/reports?period=week&week=${data.week}`)}
					class="flex-1 rounded-lg px-3 py-2 text-center text-sm transition sm:flex-none {data.period ===
					'week'
						? 'bg-indigo-600 text-white'
						: 'text-slate-400 hover:text-white'}"
				>
					{t('Weekly')}
				</a>
				<a
					href={resolve(`/reports?period=month&month=${data.month}`)}
					class="flex-1 rounded-lg px-3 py-2 text-center text-sm transition sm:flex-none {data.period ===
					'month'
						? 'bg-indigo-600 text-white'
						: 'text-slate-400 hover:text-white'}"
				>
					{t('Monthly')}
				</a>
				<a
					href={resolve(`/reports?period=year&year=${data.year}`)}
					class="flex-1 rounded-lg px-3 py-2 text-center text-sm transition sm:flex-none {data.period ===
					'year'
						? 'bg-indigo-600 text-white'
						: 'text-slate-400 hover:text-white'}"
				>
					{t('Yearly')}
				</a>
			</div>
			<a
				href={resolve(`/reports/export.csv?lang=${locale}`)}
				class="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-center text-sm font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-white sm:w-auto"
			>
				{t('Export all transactions')}
			</a>
		</div>
	</header>

	<form
		class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
		method="GET"
		action={resolve('/reports')}
	>
		<input type="hidden" name="period" value={data.period} />
		{#if data.period === 'week'}
			<label class="w-full space-y-1.5 text-xs font-medium text-slate-400 sm:w-auto">
				<span>{t('Report week')}</span>
				<input
					type="week"
					name="week"
					value={data.week}
					class="block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 sm:w-auto sm:min-w-44"
				/>
			</label>
		{:else if data.period === 'month'}
			<label class="w-full space-y-1.5 text-xs font-medium text-slate-400 sm:w-auto">
				<span>{t('Report month')}</span>
				<input
					type="month"
					name="month"
					value={data.month}
					class="block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 sm:w-auto sm:min-w-44"
				/>
			</label>
		{:else}
			<label class="w-full space-y-1.5 text-xs font-medium text-slate-400 sm:w-auto">
				<span>{t('Report year')}</span>
				<input
					type="number"
					name="year"
					min="2000"
					max="2100"
					value={data.year}
					class="block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 sm:w-32"
				/>
			</label>
		{/if}
		<button
			type="submit"
			class="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 sm:w-auto"
		>
			{t('View report')}
		</button>
	</form>

	<section class="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
		<div class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
			<p class="text-xs font-medium text-slate-400">{t('Total income')}</p>
			<p class="mt-2 text-xl font-bold break-words text-emerald-400 tabular-nums sm:text-2xl">
				{formatCurrency(data.summary.income)}
			</p>
		</div>
		<div class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
			<p class="text-xs font-medium text-slate-400">{t('Total expenses')}</p>
			<p class="mt-2 text-xl font-bold break-words text-rose-400 tabular-nums sm:text-2xl">
				{formatCurrency(data.summary.expense)}
			</p>
		</div>
		<div class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
			<p class="text-xs font-medium text-slate-400">{t('Net balance')}</p>
			<p
				class="mt-2 text-xl font-bold break-words tabular-nums sm:text-2xl {data.summary.net >= 0
					? 'text-indigo-300'
					: 'text-rose-400'}"
			>
				{formatCurrency(data.summary.net)}
			</p>
		</div>
	</section>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
		<section class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 lg:col-span-3">
			<div class="mb-5 flex flex-wrap items-center justify-between gap-2">
				<h2 class="text-lg font-semibold text-slate-100">{t('Cash flow trend')}</h2>
				<div class="flex items-center gap-3 text-xs text-slate-400">
					<span class="flex items-center gap-1.5">
						<i class="h-2 w-2 rounded-full bg-emerald-400"></i>{t('Income')}
					</span>
					<span class="flex items-center gap-1.5">
						<i class="h-2 w-2 rounded-full bg-rose-400"></i>{t('Expenses')}
					</span>
				</div>
			</div>

			<div class="overflow-x-auto overscroll-x-contain border-b border-slate-800">
				{#if hasTrendData}
					<div
						role="img"
						aria-label={t(
							data.period === 'week'
								? 'Weekly income and expense comparison'
								: 'Monthly income and expense comparison'
						)}
						class="flex h-64 min-w-max items-end gap-2 pb-2"
					>
						{#each data.trend as point (point.key)}
							<div class="flex w-11 shrink-0 flex-col items-center justify-end gap-1">
								<div class="flex h-52 w-full items-end justify-center gap-1">
									<div
										class="w-4 rounded-t-sm bg-emerald-400/80"
										style="height: {(point.income / maxTrend) * 100}%"
										title="{formatTrendLabel(point.key)} {t('Income')}: {formatCurrency(
											point.income
										)}"
									></div>
									<div
										class="w-4 rounded-t-sm bg-rose-400/80"
										style="height: {(point.expense / maxTrend) * 100}%"
										title="{formatTrendLabel(point.key)} {t('Expenses')}: {formatCurrency(
											point.expense
										)}"
									></div>
								</div>
								<span class="text-[10px] text-slate-500">{formatTrendLabel(point.key)}</span>
							</div>
						{/each}
					</div>
				{:else}
					<p class="flex h-64 items-center justify-center text-sm text-slate-500">
						{t('No cash flow to chart for this period.')}
					</p>
				{/if}
			</div>
		</section>

		<section class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 lg:col-span-2">
			<h2 class="mb-5 text-lg font-semibold text-slate-100">{t('Expenses by category')}</h2>
			{#if data.categories.length === 0}
				<p class="flex h-52 items-center justify-center text-sm text-slate-500">
					{t('No expenses in this report.')}
				</p>
			{:else}
				<div class="space-y-4">
					{#each data.categories as item (item.category)}
						<div>
							<div class="mb-1.5 flex items-center justify-between gap-3 text-sm">
								<span class="min-w-0 truncate text-slate-300">{t(item.category)}</span>
								<span class="shrink-0 font-medium text-slate-200 tabular-nums">
									{formatCurrency(item.amount)}
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-slate-800">
								<div
									class="h-full rounded-full bg-violet-400"
									style="width: {(item.amount / data.summary.expense) * 100}%"
								></div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	</div>

	<section
		id="transactions"
		class="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5"
	>
		<div class="mb-2 flex items-center justify-between">
			<h2 class="text-lg font-semibold text-slate-100">{t('Report transactions')}</h2>
			<span class="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-400">
				{data.totalTransactions}
				{t('transactions')}
			</span>
		</div>

		{#if data.transactions.length === 0}
			<p class="flex min-h-40 items-center justify-center text-sm text-slate-500">
				{t('No transactions found for this period.')}
			</p>
		{:else}
			<div class="divide-y divide-slate-800">
				{#each data.transactions as tx (tx.id)}
					<div class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-4">
						<div class="min-w-0">
							<p class="truncate font-medium text-slate-100">{tx.title}</p>
							<p class="truncate text-xs text-slate-400">
								{t(tx.category)} • {formatTransactionDate(tx.date)}
							</p>
						</div>
						<span
							class="shrink-0 font-semibold whitespace-nowrap tabular-nums {tx.type === 'income'
								? 'text-emerald-400'
								: 'text-rose-400'}"
						>
							{tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
						</span>
					</div>
				{/each}
			</div>
		{/if}

		{#if data.pageCount > 1}
			<div
				class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-sm"
			>
				{#if data.page > 1}
					<a
						href={reportHref(data.page - 1)}
						class="rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-white"
					>
						{t('Previous')}
					</a>
				{:else}
					<span class="rounded-lg border border-slate-800 px-3 py-1.5 font-medium text-slate-600">
						{t('Previous')}
					</span>
				{/if}
				<span class="text-slate-400">{t('Page')} {data.page} / {data.pageCount}</span>
				{#if data.page < data.pageCount}
					<a
						href={reportHref(data.page + 1)}
						class="rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-white"
					>
						{t('Next')}
					</a>
				{:else}
					<span class="rounded-lg border border-slate-800 px-3 py-1.5 font-medium text-slate-600">
						{t('Next')}
					</span>
				{/if}
			</div>
		{/if}
	</section>
</div>
