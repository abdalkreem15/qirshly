<script lang="ts">
	import { getLocalization } from '#lib/i18n.js';
	import { transactionArrow, type IconName } from '#lib/icons.js';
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
			icon: transactionArrow('income')
		},
		{
			key: 'expense',
			label: 'Total Expenses',
			amount: (v) => v.totalExpense,
			sign: 'expense',
			icon: transactionArrow('expense')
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
</script>

<section
	class="grid grid-cols-1 gap-px overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4"
	aria-label={t('Financial overview')}
>
	{#each rows as metric (metric.key)}
		<div class="summary-card min-w-0 p-4 sm:p-5">
			<div class="flex items-center gap-2.5">
				<span class="summary-card-icon" data-tone={metric.key}>
					<AppIcon name={metric.icon} class="h-4 w-4" />
				</span>
				<p class="text-xs leading-snug font-semibold text-[var(--ink-2)]">
					{t(metric.label)}
				</p>
			</div>

			<p
				class="mt-3.5 min-w-0 text-[clamp(1.1rem,2.2vw,1.6rem)] leading-tight font-semibold {amountTone(
					metric.key,
					metric.value
				)}"
			>
				<Money amount={metric.value} sign={metric.sign} />
			</p>
		</div>
	{/each}
</section>
