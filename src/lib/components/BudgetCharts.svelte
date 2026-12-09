<script lang="ts">
	import {
		Chart,
		ArcElement,
		Tooltip,
		Legend,
		DoughnutController,
		BarController,
		CategoryScale,
		LinearScale,
		BarElement
	} from 'chart.js';
	import type { Transaction } from '#lib/server/db/schema.js';
	import { SvelteMap } from 'svelte/reactivity';
	import { getLocalization } from '#lib/i18n.js';

	Chart.register(
		ArcElement,
		Tooltip,
		Legend,
		DoughnutController,
		BarController,
		CategoryScale,
		LinearScale,
		BarElement
	);

	interface Props {
		transactions: Transaction[];
		totalIncome: number;
		totalExpense: number;
	}

	let { transactions, totalIncome, totalExpense }: Props = $props();
	const { t, formatCurrency } = getLocalization();

	let categoryCanvas = $state<HTMLCanvasElement | null>(null);
	let cashflowCanvas = $state<HTMLCanvasElement | null>(null);

	let expensesByCategory = $derived.by(() => {
		const map = new SvelteMap<string, number>();
		for (const tx of transactions) {
			if (tx.type === 'expense') {
				const cat = tx.category || 'General';
				map.set(cat, (map.get(cat) ?? 0) + tx.amount);
			}
		}
		return {
			labels: Array.from(map.keys()),
			values: Array.from(map.values())
		};
	});

	$effect(() => {
		if (!categoryCanvas) return;

		const labels =
			expensesByCategory.labels.length > 0
				? expensesByCategory.labels.map((label) => t(label))
				: [t('No expenses yet')];
		const data = expensesByCategory.values.length > 0 ? expensesByCategory.values : [1];

		const chart = new Chart(categoryCanvas, {
			type: 'doughnut',
			data: {
				labels,
				datasets: [
					{
						data,
						backgroundColor: ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6'],
						borderWidth: 0
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				plugins: {
					tooltip: {
						callbacks: {
							label: (context) => `${context.label}: ${formatCurrency(Number(context.parsed))}`
						}
					},
					legend: {
						position: 'bottom',
						labels: { color: '#cbd5e1' }
					}
				}
			}
		});

		return () => chart.destroy();
	});

	$effect(() => {
		if (!cashflowCanvas) return;

		const chart = new Chart(cashflowCanvas, {
			type: 'bar',
			data: {
				labels: [t('Income'), t('Expenses')],
				datasets: [
					{
						label: t('Amount'),
						data: [totalIncome, totalExpense],
						backgroundColor: ['#10b981', '#f43f5e'],
						borderRadius: 6
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				plugins: {
					legend: { display: false },
					tooltip: {
						callbacks: {
							label: (context) =>
								`${context.dataset.label}: ${formatCurrency(Number(context.parsed.y))}`
						}
					}
				},
				scales: {
					x: { ticks: { color: '#cbd5e1' }, grid: { display: false } },
					y: {
						ticks: {
							color: '#94a3b8',
							callback: (value) => formatCurrency(Number(value))
						},
						grid: { color: 'rgba(148, 163, 184, 0.15)' }
					}
				}
			}
		});

		return () => chart.destroy();
	});
</script>

<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
	<div class="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5">
		<div class="mb-3 flex items-center justify-between">
			<h3 class="text-sm font-semibold text-slate-200">{t('Expenses by category')}</h3>
			<span class="h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.8)]"
			></span>
		</div>
		<div class="h-60">
			<canvas bind:this={categoryCanvas}></canvas>
		</div>
	</div>

	<div class="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5">
		<div class="mb-3 flex items-center justify-between">
			<h3 class="text-sm font-semibold text-slate-200">{t('Income vs. expenses')}</h3>
			<span class="text-[11px] text-slate-500">{t('Overview')}</span>
		</div>
		<div class="h-60">
			<canvas bind:this={cashflowCanvas}></canvas>
		</div>
	</div>
</div>
