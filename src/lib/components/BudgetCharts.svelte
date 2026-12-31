<script lang="ts">
	import { transactionArrow } from '#lib/icons.js';
	import { getLocalization } from '#lib/i18n.js';
	import AppIcon from './AppIcon.svelte';
	import Money from './Money.svelte';

	interface CategorySpending {
		category: string;
		amount: number;
	}

	interface Props {
		expenseByCategory: CategorySpending[];
		totalIncome: number;
		totalExpense: number;
	}

	let { expenseByCategory, totalIncome, totalExpense }: Props = $props();

	const localization = getLocalization();
	const { t, formatCurrency } = localization;
	let locale = $derived(localization.locale);

	let activeCategory = $state<number | null>(null);

	let categoryItems = $derived.by(() => {
		// Re-translate category names when the interface language changes.
		void locale;
		const items = expenseByCategory.filter((item) => item.amount > 0);
		const total = items.reduce((sum, item) => sum + item.amount, 0);

		return items.map((item, index) => ({
			...item,
			label: t(item.category),
			share: total > 0 ? (item.amount / total) * 100 : 0,
			color: `var(--chart-${(index % 8) + 1})`
		}));
	});

	let categoryTotal = $derived(categoryItems.reduce((sum, item) => sum + item.amount, 0));
	let netBalance = $derived(totalIncome - totalExpense);
	let comparisonMax = $derived(Math.max(totalIncome, totalExpense, 1));

	let percentFormatter = $derived(
		new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			style: 'percent',
			maximumFractionDigits: 1
		})
	);

	let incomeWidth = $derived((totalIncome / comparisonMax) * 100);
	let expenseWidth = $derived((totalExpense / comparisonMax) * 100);
</script>

<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
	<section class="panel">
		<div class="flex items-start justify-between gap-3">
			<div class="flex min-w-0 items-start gap-2.5">
				<span
					class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
				>
					<AppIcon name="pie" class="h-4 w-4" />
				</span>
				<div class="min-w-0">
					<h3 class="section-title text-lg">{t('Expenses by category')}</h3>
					<p class="mt-1 text-xs text-[var(--muted)]">
						{#if categoryItems.length > 0}
							<Money amount={categoryTotal} class="font-medium text-[var(--ink-2)]" />
						{:else}
							{t('No expenses yet')}
						{/if}
					</p>
				</div>
			</div>
			{#if categoryItems.length > 0}
				<span class="count-badge shrink-0">{categoryItems.length}</span>
			{/if}
		</div>

		{#if categoryItems.length === 0}
			<div
				class="mt-4 flex min-h-40 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--line)] bg-[var(--inset)] px-4 text-center"
			>
				<span
					class="mb-2.5 grid h-9 w-9 place-items-center rounded-full bg-[var(--surface)] text-[var(--muted)]"
				>
					<AppIcon name="pie" class="h-4 w-4" />
				</span>
				<p class="text-sm text-[var(--muted)]">{t('No expenses yet')}</p>
			</div>
		{:else}
			<div
				class="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-[var(--inset)]"
				role="img"
				aria-label="{t('Expenses by category chart')}: {t('Expenses')} {formatCurrency(
					categoryTotal
				)}"
			>
				{#each categoryItems as item, index (item.category)}
					<span
						class="h-full transition-opacity duration-150 motion-reduce:transition-none"
						style="width: {item.share}%; background: {item.color}; opacity: {activeCategory ===
							null || activeCategory === index
							? 1
							: 0.35};"
					></span>
				{/each}
			</div>

			<ul class="mt-4 space-y-1">
				{#each categoryItems as item, index (item.category)}
					<li
						class="rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-[var(--inset)] motion-reduce:transition-none"
						onpointerenter={() => (activeCategory = index)}
						onpointerleave={() => (activeCategory = null)}
					>
						<div class="flex items-baseline justify-between gap-3">
							<span class="flex min-w-0 items-center gap-2">
								<span
									class="h-2.5 w-2.5 shrink-0 rounded-sm"
									style="background: {item.color}"
									aria-hidden="true"
								></span>
								<span class="truncate text-sm font-medium text-[var(--ink)]">
									{item.label}
								</span>
							</span>
							<span class="flex shrink-0 items-baseline gap-2 text-xs">
								<Money amount={item.amount} class="font-medium text-[var(--ink-2)]" />
								<span class="w-12 text-end text-[var(--muted)] tabular-nums">
									{percentFormatter.format(item.share / 100)}
								</span>
							</span>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="panel">
		<div class="flex items-start justify-between gap-3">
			<div class="flex min-w-0 items-start gap-2.5">
				<span
					class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--income-soft)] text-[var(--income)]"
				>
					<AppIcon name="reports" class="h-4 w-4" />
				</span>
				<div class="min-w-0">
					<h3 class="section-title text-lg">{t('Income vs. expenses')}</h3>
					<p class="mt-1 text-xs text-[var(--muted)]">{t('Overview')}</p>
				</div>
			</div>
		</div>

		<div class="mt-5 space-y-4" role="group" aria-label={t('Income vs. expenses chart')}>
			<div>
				<div class="flex items-baseline justify-between gap-3">
					<span class="flex items-center gap-1.5 text-sm font-medium text-[var(--ink-2)]">
						<span
							class="grid h-5 w-5 place-items-center rounded-full bg-[var(--income-soft)] text-[var(--income)]"
							aria-hidden="true"
						>
							<AppIcon name={transactionArrow('income')} class="h-3 w-3" />
						</span>
						{t('Income')}
					</span>
					<Money
						amount={totalIncome}
						sign="income"
						class="text-sm font-semibold text-[var(--income)]"
					/>
				</div>
				<div class="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--inset)]">
					<div
						class="h-full rounded-full bg-[var(--income)] transition-[width] duration-500 motion-reduce:transition-none"
						style="width: {incomeWidth}%"
					></div>
				</div>
			</div>

			<div>
				<div class="flex items-baseline justify-between gap-3">
					<span class="flex items-center gap-1.5 text-sm font-medium text-[var(--ink-2)]">
						<span
							class="grid h-5 w-5 place-items-center rounded-full bg-[var(--expense-soft)] text-[var(--expense)]"
							aria-hidden="true"
						>
							<AppIcon name={transactionArrow('expense')} class="h-3 w-3" />
						</span>
						{t('Expenses')}
					</span>
					<Money
						amount={totalExpense}
						sign="expense"
						class="text-sm font-semibold text-[var(--expense)]"
					/>
				</div>
				<div class="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[var(--inset)]">
					<div
						class="h-full rounded-full bg-[var(--expense)] transition-[width] duration-500 motion-reduce:transition-none"
						style="width: {expenseWidth}%"
					></div>
				</div>
			</div>
		</div>

		<div class="mt-5 flex items-baseline justify-between gap-3 border-t border-[var(--line)] pt-4">
			<span class="text-xs font-semibold text-[var(--muted)]">{t('Net Balance')}</span>
			<Money
				amount={netBalance}
				sign="signed"
				class="text-base font-semibold {netBalance < 0
					? 'text-[var(--expense)]'
					: 'text-[var(--ink)]'}"
			/>
		</div>
	</section>
</div>
