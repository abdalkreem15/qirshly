<script lang="ts">
	import { getLocalization } from '#lib/i18n.js';
	import type { IconName } from '#lib/icons.js';
	import AppIcon from './AppIcon.svelte';
	import Money from './Money.svelte';

	type MoneySign = 'none' | 'income' | 'expense' | 'signed';

	interface Props {
		totalIncome: number;
		totalExpense: number;
		netBalance: number;
		remainingBudget: number;
	}

	let { totalIncome, totalExpense, netBalance, remainingBudget }: Props = $props();
	const { t } = getLocalization();

	const metrics: {
		key: 'net' | 'income' | 'expense' | 'remaining';
		label: string;
		amount: (values: Props) => number;
		sign: MoneySign;
		icon: IconName;
	}[] = [
		{
			key: 'net',
			label: 'Net Balance',
			amount: (v) => v.netBalance,
			sign: 'signed',
			icon: 'wallet'
		},
		{
			key: 'income',
			label: 'Total Income',
			amount: (v) => v.totalIncome,
			sign: 'income',
			icon: 'arrow-down'
		},
		{
			key: 'expense',
			label: 'Total Expenses',
			amount: (v) => v.totalExpense,
			sign: 'expense',
			icon: 'arrow-up'
		},
		{
			key: 'remaining',
			label: 'Remaining Monthly Budget',
			amount: (v) => v.remainingBudget,
			sign: 'signed',
			icon: 'target'
		}
	];

	const values = $derived({ totalIncome, totalExpense, netBalance, remainingBudget });
	const rows = $derived(metrics.map((metric) => ({ ...metric, value: metric.amount(values) })));

	function amountTone(key: string, value: number) {
		if (key === 'net') return value < 0 ? 'text-[var(--expense)]' : 'text-[var(--ink)]';
		if (key === 'income') return 'text-[var(--income)]';
		if (key === 'expense') return 'text-[var(--expense)]';
		return value < 0 ? 'text-[var(--expense)]' : 'text-[var(--primary)]';
	}

	function barTone(key: string, value: number) {
		if (key === 'net') return value < 0 ? 'bg-[var(--expense)]' : 'bg-[var(--primary)]';
		if (key === 'income') return 'bg-[var(--income)]';
		if (key === 'expense') return 'bg-[var(--expense)]';
		return value < 0 ? 'bg-[var(--expense)]' : 'bg-[var(--accent-bright)]';
	}
</script>

<section
	class="grid grid-cols-1 gap-px overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4"
	aria-label={t('Financial overview')}
>
	{#each rows as metric (metric.key)}
		<div class="min-w-0 bg-[var(--surface)] p-4 sm:p-5">
			<div class="flex items-start justify-between gap-2">
				<div class="flex min-w-0 items-center gap-2">
					<span class="h-0.5 w-5 shrink-0 rounded-full {barTone(metric.key, metric.value)}"></span>
					<p class="text-xs leading-snug font-semibold text-[var(--ink-2)]">
						{t(metric.label)}
					</p>
				</div>
				<AppIcon name={metric.icon} class="h-4 w-4 shrink-0 text-[var(--muted)]" />
			</div>

			<p
				class="mt-3 min-w-0 text-[clamp(1.1rem,2.2vw,1.6rem)] leading-tight font-semibold {amountTone(
					metric.key,
					metric.value
				)}"
			>
				<Money amount={metric.value} sign={metric.sign} />
			</p>
		</div>
	{/each}
</section>
