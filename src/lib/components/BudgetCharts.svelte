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
			expensesByCategory.labels.length > 0 ? expensesByCategory.labels : ['No expenses yet'];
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
				labels: ['Income', 'Expenses'],
				datasets: [
					{
						label: 'Amount',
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
					legend: { display: false }
				},
				scales: {
					x: { ticks: { color: '#cbd5e1' }, grid: { display: false } },
					y: {
						ticks: { color: '#94a3b8' },
						grid: { color: 'rgba(148, 163, 184, 0.15)' }
					}
				}
			}
		});

		return () => chart.destroy();
	});
</script>

<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
	<div class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
		<h3 class="mb-3 text-sm font-semibold text-slate-200">Expenses by Category</h3>
		<div class="h-60">
			<canvas bind:this={categoryCanvas}></canvas>
		</div>
	</div>

	<div class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
		<h3 class="mb-3 text-sm font-semibold text-slate-200">Income vs. Expenses</h3>
		<div class="h-60">
			<canvas bind:this={cashflowCanvas}></canvas>
		</div>
	</div>
</div>
