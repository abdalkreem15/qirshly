<script lang="ts">
	import { resolve } from '$app/paths';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import Money from '#lib/components/Money.svelte';
	import type { Transaction } from '#lib/server/db/schema.js';
	import { transactionArrow } from '#lib/icons.js';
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
		periodTransactionCount: number;
		filterCategories: string[];
		filters: {
			q: string;
			type: 'all' | 'income' | 'expense';
			category: string;
		};
	}

	let { data }: { data: ReportData } = $props();
	const localization = getLocalization();
	const { t } = localization;
	let locale = $derived(localization.locale);

	let maxTrend = $derived(
		Math.max(1, ...data.trend.flatMap((point) => [point.income, point.expense]))
	);
	let hasTrendData = $derived(data.trend.some((point) => point.income > 0 || point.expense > 0));

	let percentFormatter = $derived(
		new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			style: 'percent',
			maximumFractionDigits: 1
		})
	);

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

	const filterParams = () => {
		const params: string[] = [];
		if (data.filters.q) params.push(`q=${encodeURIComponent(data.filters.q)}`);
		if (data.filters.type !== 'all') params.push(`type=${data.filters.type}`);
		if (data.filters.category) params.push(`category=${encodeURIComponent(data.filters.category)}`);
		return params;
	};

	const scopeParams = (period: ReportData['period'] = data.period) => {
		const params = [`period=${period}`];
		if (period === 'week') params.push(`week=${encodeURIComponent(data.week)}`);
		else if (period === 'month') params.push(`month=${encodeURIComponent(data.month)}`);
		else params.push(`year=${encodeURIComponent(data.year)}`);
		return params;
	};

	const reportHref = (page: number) =>
		resolve(`/reports?${[...scopeParams(), ...filterParams(), `page=${page}`].join('&')}`);

	const periodHref = (period: ReportData['period']) =>
		resolve(`/reports?${[...scopeParams(period), ...filterParams()].join('&')}`);

	const clearFiltersHref = resolve(`/reports?${scopeParams().join('&')}`);

	let hasFilters = $derived(
		data.filters.q.length > 0 || data.filters.type !== 'all' || data.filters.category.length > 0
	);

	let categoryRows = $derived(
		data.categories.map((item, index) => ({
			...item,
			share: data.summary.expense > 0 ? item.amount / data.summary.expense : 0,
			color: `var(--chart-${(index % 8) + 1})`
		}))
	);

	const periods: { value: ReportData['period']; label: string }[] = [
		{ value: 'week', label: 'Weekly' },
		{ value: 'month', label: 'Monthly' },
		{ value: 'year', label: 'Yearly' }
	];
</script>

<div class="space-y-6">
	<header class="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
		<div>
			<p class="kicker flex items-center gap-2">
				<span class="h-px w-5 bg-[var(--accent)]" aria-hidden="true"></span>
				{t('Financial reports')}
			</p>
			<h1 class="display-title mt-2">{reportTitle}</h1>
		</div>

		<div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
			<nav
				class="flex w-full items-center gap-1 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-1 sm:w-auto"
				aria-label={t('Period')}
			>
				{#each periods as period (period.value)}
					<a
						href={periodHref(period.value)}
						aria-current={data.period === period.value ? 'page' : undefined}
						class="flex min-h-10 flex-1 items-center justify-center rounded-lg px-3 text-sm font-medium transition-colors sm:flex-none {data.period ===
						period.value
							? 'bg-[var(--ink)] text-[var(--canvas)]'
							: 'text-[var(--ink-2)] hover:bg-[var(--inset)] hover:text-[var(--ink)]'}"
					>
						{t(period.label)}
					</a>
				{/each}
			</nav>

			<div class="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
				<a href={resolve(`/reports/export.csv?lang=${locale}`)} class="btn btn-secondary btn-sm">
					<AppIcon name="download" class="h-3.5 w-3.5" />
					{t('Export all transactions')}
				</a>
				<a href={resolve('/import')} class="btn btn-secondary btn-sm">
					<AppIcon name="upload" class="h-3.5 w-3.5" />
					{t('Import CSV')}
				</a>
			</div>
		</div>
	</header>

	<form
		class="flex flex-col gap-3 border-y border-[var(--line)] py-4 sm:flex-row sm:flex-wrap sm:items-end"
		method="GET"
		action={resolve('/reports')}
	>
		<input type="hidden" name="period" value={data.period} />
		{#if data.filters.q}
			<input type="hidden" name="q" value={data.filters.q} />
		{/if}
		{#if data.filters.type !== 'all'}
			<input type="hidden" name="type" value={data.filters.type} />
		{/if}
		{#if data.filters.category}
			<input type="hidden" name="category" value={data.filters.category} />
		{/if}
		{#if data.period === 'week'}
			<label class="block w-full sm:w-auto">
				<span class="field-label">{t('Report week')}</span>
				<input type="week" name="week" value={data.week} class="field sm:w-auto sm:min-w-44" />
			</label>
		{:else if data.period === 'month'}
			<label class="block w-full sm:w-auto">
				<span class="field-label">{t('Report month')}</span>
				<input type="month" name="month" value={data.month} class="field sm:w-auto sm:min-w-44" />
			</label>
		{:else}
			<label class="block w-full sm:w-auto">
				<span class="field-label">{t('Report year')}</span>
				<input
					type="number"
					name="year"
					min="2000"
					max="2100"
					value={data.year}
					class="field sm:w-32"
				/>
			</label>
		{/if}
		<button type="submit" class="btn btn-primary w-full sm:w-auto">
			{t('View report')}
		</button>
	</form>

	<section
		class="grid grid-cols-1 gap-px overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--line)] sm:grid-cols-3"
	>
		<div class="min-w-0 bg-[var(--surface)] p-4 sm:p-5">
			<div class="flex items-center gap-2">
				<span class="h-0.5 w-5 shrink-0 rounded-full bg-[var(--income)]" aria-hidden="true"></span>
				<p class="text-xs font-semibold text-[var(--ink-2)]">{t('Total income')}</p>
			</div>
			<p
				class="mt-3 text-[clamp(1.15rem,2.2vw,1.55rem)] leading-tight font-semibold text-[var(--income)]"
			>
				<Money amount={data.summary.income} sign="income" />
			</p>
		</div>
		<div class="min-w-0 bg-[var(--surface)] p-4 sm:p-5">
			<div class="flex items-center gap-2">
				<span class="h-0.5 w-5 shrink-0 rounded-full bg-[var(--expense)]" aria-hidden="true"></span>
				<p class="text-xs font-semibold text-[var(--ink-2)]">{t('Total expenses')}</p>
			</div>
			<p
				class="mt-3 text-[clamp(1.15rem,2.2vw,1.55rem)] leading-tight font-semibold text-[var(--expense)]"
			>
				<Money amount={data.summary.expense} sign="expense" />
			</p>
		</div>
		<div class="min-w-0 bg-[var(--surface)] p-4 sm:p-5">
			<div class="flex items-center gap-2">
				<span
					class="h-0.5 w-5 shrink-0 rounded-full {data.summary.net < 0
						? 'bg-[var(--expense)]'
						: 'bg-[var(--primary)]'}"
					aria-hidden="true"
				></span>
				<p class="text-xs font-semibold text-[var(--ink-2)]">{t('Net balance')}</p>
			</div>
			<p
				class="mt-3 text-[clamp(1.15rem,2.2vw,1.55rem)] leading-tight font-semibold {data.summary
					.net < 0
					? 'text-[var(--expense)]'
					: 'text-[var(--primary)]'}"
			>
				<Money amount={data.summary.net} sign="signed" />
			</p>
		</div>
	</section>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-5">
		<section class="panel min-w-0 lg:col-span-3">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-2.5">
					<span
						class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
					>
						<AppIcon name="reports" class="h-4 w-4" />
					</span>
					<h2 class="section-title text-xl">{t('Cash flow trend')}</h2>
				</div>
				<div class="flex items-center gap-3 text-xs text-[var(--muted)]">
					<span class="flex items-center gap-1.5">
						<i class="h-2 w-2 rounded-full bg-[var(--income)]" aria-hidden="true"></i>
						{t('Income')}
					</span>
					<span class="flex items-center gap-1.5">
						<i class="h-2 w-2 rounded-full bg-[var(--expense)]" aria-hidden="true"></i>
						{t('Expenses')}
					</span>
				</div>
			</div>

			{#if hasTrendData}
				<div class="mt-4">
					<table class="w-full table-fixed text-start text-xs sm:text-sm">
						<caption class="sr-only">
							{t(
								data.period === 'week'
									? 'Weekly income and expense comparison'
									: 'Monthly income and expense comparison'
							)}
						</caption>
						<colgroup>
							<col class="w-[24%] sm:w-[22%]" />
							<col class="w-[38%]" />
							<col class="w-[38%]" />
						</colgroup>
						<thead>
							<tr class="border-b border-[var(--line)] text-[11px] text-[var(--muted)] sm:text-xs">
								<th scope="col" class="py-2 pe-1 text-start font-semibold sm:pe-3">
									{t('Period')}
								</th>
								<th scope="col" class="px-1 py-2 text-start font-semibold sm:px-2">
									{t('Income')}
								</th>
								<th scope="col" class="px-1 py-2 text-start font-semibold sm:px-2">
									{t('Expenses')}
								</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-[var(--line)]">
							{#each data.trend as point (point.key)}
								<tr>
									<th
										scope="row"
										class="py-2.5 pe-1 text-start text-[11px] font-medium break-words text-[var(--ink-2)] sm:pe-3 sm:text-xs"
									>
										{formatTrendLabel(point.key)}
									</th>
									<td class="px-1 py-2.5 align-middle sm:px-2">
										<div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
											<div
												class="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--inset)] sm:h-2"
											>
												<div
													class="h-full rounded-full bg-[var(--income)]"
													style="width: {(point.income / maxTrend) * 100}%"
												></div>
											</div>
											<Money
												amount={point.income}
												class="text-[10px] leading-tight font-medium text-[var(--income)] sm:shrink-0 sm:text-xs"
											/>
										</div>
									</td>
									<td class="px-1 py-2.5 align-middle sm:px-2">
										<div class="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
											<div
												class="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--inset)] sm:h-2"
											>
												<div
													class="h-full rounded-full bg-[var(--expense)]"
													style="width: {(point.expense / maxTrend) * 100}%"
												></div>
											</div>
											<Money
												amount={point.expense}
												class="text-[10px] leading-tight font-medium text-[var(--expense)] sm:shrink-0 sm:text-xs"
											/>
										</div>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<p
					class="mt-4 flex min-h-48 items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--inset)] px-4 text-center text-sm text-[var(--muted)]"
				>
					{t('No cash flow to chart for this period.')}
				</p>
			{/if}
		</section>

		<section class="panel min-w-0 lg:col-span-2">
			<div class="flex items-center gap-2.5">
				<span
					class="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--expense-soft)] text-[var(--expense)]"
				>
					<AppIcon name="pie" class="h-4 w-4" />
				</span>
				<h2 class="section-title text-xl">{t('Expenses by category')}</h2>
			</div>

			{#if categoryRows.length === 0}
				<p
					class="mt-4 flex min-h-48 items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--inset)] px-4 text-center text-sm text-[var(--muted)]"
				>
					{t('No expenses in this report.')}
				</p>
			{:else}
				<ul class="mt-4 space-y-3.5">
					{#each categoryRows as item (item.category)}
						<li>
							<div class="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
								<span class="flex min-w-0 items-center gap-2">
									<span
										class="h-2.5 w-2.5 shrink-0 rounded-sm"
										style="background: {item.color}"
										aria-hidden="true"
									></span>
									<span class="min-w-0 truncate text-[var(--ink)]">{t(item.category)}</span>
								</span>
								<span class="flex shrink-0 items-baseline gap-2 text-xs">
									<Money amount={item.amount} class="font-semibold text-[var(--ink)]" />
									<span class="w-11 text-end text-[var(--muted)] tabular-nums">
										{percentFormatter.format(item.share)}
									</span>
								</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full bg-[var(--inset)]">
								<div
									class="h-full rounded-full"
									style="width: {item.share * 100}%; background: {item.color}"
								></div>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section id="transactions" class="panel-flush min-w-0 scroll-mt-24">
		<div
			class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-4 sm:px-5"
		>
			<h2 class="section-title text-xl">{t('Report transactions')}</h2>
			<span class="count-badge shrink-0">
				{#if hasFilters}
					{data.totalTransactions} / {data.periodTransactionCount}
				{:else}
					{data.totalTransactions}
				{/if}
				{t('transactions')}
			</span>
		</div>

		<form
			method="GET"
			action={resolve('/reports')}
			class="flex flex-col gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end sm:px-5"
		>
			<input type="hidden" name="period" value={data.period} />
			{#if data.period === 'week'}
				<input type="hidden" name="week" value={data.week} />
			{:else if data.period === 'month'}
				<input type="hidden" name="month" value={data.month} />
			{:else}
				<input type="hidden" name="year" value={data.year} />
			{/if}

			<label class="block w-full sm:min-w-0 sm:flex-1">
				<span class="field-label">{t('Search transactions')}</span>
				<input
					type="search"
					name="q"
					value={data.filters.q}
					maxlength="120"
					placeholder={t('Search by title or category')}
					class="field"
				/>
			</label>

			<label class="block w-full sm:w-auto">
				<span class="field-label">{t('Type')}</span>
				<select name="type" class="field sm:w-40">
					<option value="all" selected={data.filters.type === 'all'}>{t('All types')}</option>
					<option value="income" selected={data.filters.type === 'income'}>{t('Income')}</option>
					<option value="expense" selected={data.filters.type === 'expense'}>
						{t('Expense')}
					</option>
				</select>
			</label>

			<label class="block w-full sm:w-auto">
				<span class="field-label">{t('Category')}</span>
				<select name="category" class="field sm:w-48">
					<option value="" selected={!data.filters.category}>{t('All categories')}</option>
					{#if data.filters.category && !data.filterCategories.includes(data.filters.category)}
						<option value={data.filters.category} selected>{t(data.filters.category)}</option>
					{/if}
					{#each data.filterCategories as category (category)}
						<option value={category} selected={data.filters.category === category}>
							{t(category)}
						</option>
					{/each}
				</select>
			</label>

			<div class="flex w-full gap-2 sm:w-auto">
				<button type="submit" class="btn btn-primary flex-1 sm:flex-none">
					{t('Apply filters')}
				</button>
				{#if hasFilters}
					<a href={clearFiltersHref} class="btn btn-secondary">
						{t('Clear')}
					</a>
				{/if}
			</div>
		</form>

		{#if data.transactions.length === 0}
			<div class="flex min-h-48 flex-col items-center justify-center px-5 py-8 text-center">
				<span
					class="mb-3 grid h-10 w-10 place-items-center rounded-full bg-[var(--inset)] text-[var(--muted)]"
				>
					<AppIcon name="search" class="h-4 w-4" />
				</span>
				<p class="text-sm text-[var(--muted)]">
					{hasFilters
						? t('No transactions match your filters.')
						: t('No transactions found for this period.')}
				</p>
			</div>
		{:else}
			<ul class="divide-y divide-[var(--line)]">
				{#each data.transactions as tx (tx.id)}
					<li
						class="grid gap-2 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-5"
					>
						<div class="flex min-w-0 items-start gap-3">
							<span
								class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg {tx.type ===
								'income'
									? 'bg-[var(--income-soft)] text-[var(--income)]'
									: 'bg-[var(--expense-soft)] text-[var(--expense)]'}"
								aria-hidden="true"
							>
								<AppIcon name={transactionArrow(tx.type)} class="h-3.5 w-3.5" />
							</span>
							<div class="min-w-0">
								<p class="text-sm font-medium break-words text-[var(--ink)]">{tx.title}</p>
								<p class="mt-0.5 text-xs break-words text-[var(--muted)]">
									{t(tx.category)} ·
									<span class="tabular-nums">{formatTransactionDate(tx.date)}</span>
								</p>
							</div>
						</div>
						<Money
							amount={tx.amount}
							sign={tx.type === 'income' ? 'income' : 'expense'}
							class="ps-11 text-sm font-semibold sm:shrink-0 sm:ps-0 {tx.type === 'income'
								? 'text-[var(--income)]'
								: 'text-[var(--expense)]'}"
						/>
					</li>
				{/each}
			</ul>
		{/if}

		{#if data.pageCount > 1}
			<div
				class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3.5 text-sm sm:px-5"
			>
				{#if data.page > 1}
					<a href={reportHref(data.page - 1)} class="btn btn-secondary btn-sm">
						{t('Previous')}
					</a>
				{:else}
					<span
						class="btn btn-secondary btn-sm pointer-events-none opacity-45"
						aria-disabled="true"
					>
						{t('Previous')}
					</span>
				{/if}
				<span class="text-xs text-[var(--muted)] tabular-nums">
					{t('Page')}
					{data.page} / {data.pageCount}
				</span>
				{#if data.page < data.pageCount}
					<a href={reportHref(data.page + 1)} class="btn btn-secondary btn-sm">
						{t('Next')}
					</a>
				{:else}
					<span
						class="btn btn-secondary btn-sm pointer-events-none opacity-45"
						aria-disabled="true"
					>
						{t('Next')}
					</span>
				{/if}
			</div>
		{/if}
	</section>
</div>
