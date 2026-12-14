<script lang="ts">
	import { getLocalization } from '#lib/i18n.js';

	type ChartModule = typeof import('chart.js');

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

	let container = $state<HTMLDivElement | null>(null);
	let categoryCanvas = $state<HTMLCanvasElement | null>(null);
	let cashflowCanvas = $state<HTMLCanvasElement | null>(null);
	let chartsVisible = $state(false);
	let chartLibrary = $state<ChartModule | null>(null);

	let categoryData = $derived.by(() => {
		// Re-translate category names when the interface language changes.
		void locale;
		const items = expenseByCategory.filter((item) => item.amount > 0);
		return {
			labels: items.map((item) => t(item.category)),
			values: items.map((item) => item.amount)
		};
	});

	// Chart.js is ~60 kB gzipped. Keep it out of the dashboard's initial bundle
	// and fetch it only when the charts are about to enter the viewport.
	$effect(() => {
		if (!container || chartsVisible) return;

		if (typeof IntersectionObserver === 'undefined') {
			chartsVisible = true;
			return;
		}

		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					chartsVisible = true;
					observer.disconnect();
				}
			},
			{ rootMargin: '200px 0px' }
		);

		observer.observe(container);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!chartsVisible || chartLibrary) return;

		let cancelled = false;
		void import('chart.js')
			.then((module) => {
				if (!cancelled) chartLibrary = module;
			})
			.catch(() => {
				// Leave the placeholder in place; the rest of the dashboard still works.
			});

		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		const lib = chartLibrary;
		if (!lib) return;

		lib.Chart.register(
			lib.ArcElement,
			lib.Tooltip,
			lib.Legend,
			lib.DoughnutController,
			lib.BarController,
			lib.CategoryScale,
			lib.LinearScale,
			lib.BarElement
		);
	});

	$effect(() => {
		const lib = chartLibrary;
		if (!lib || !categoryCanvas) return;

		// Track locale so labels are recreated after a language switch.
		void locale;

		const hasData = categoryData.labels.length > 0;
		const labels = hasData ? categoryData.labels : [t('No expenses yet')];
		const values = hasData ? categoryData.values : [1];
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const compact = window.matchMedia('(max-width: 640px)').matches;

		const chart = new lib.Chart(categoryCanvas, {
			type: 'doughnut',
			data: {
				labels,
				datasets: [
					{
						data: values,
						backgroundColor: ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6'],
						borderWidth: 0
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				animation: reduceMotion ? false : undefined,
				plugins: {
					tooltip: {
						titleFont: { size: compact ? 11 : 12 },
						bodyFont: { size: compact ? 11 : 12 },
						callbacks: {
							label: (context) => `${context.label}: ${formatCurrency(Number(context.parsed))}`
						}
					},
					legend: {
						position: 'bottom',
						labels: {
							color: '#cbd5e1',
							boxWidth: 10,
							boxHeight: 10,
							padding: compact ? 10 : 14,
							font: { size: compact ? 10 : 12 }
						}
					}
				}
			}
		});

		return () => chart.destroy();
	});

	$effect(() => {
		const lib = chartLibrary;
		if (!lib || !cashflowCanvas) return;

		void locale;

		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const compact = window.matchMedia('(max-width: 640px)').matches;

		const chart = new lib.Chart(cashflowCanvas, {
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
				animation: reduceMotion ? false : undefined,
				plugins: {
					legend: { display: false },
					tooltip: {
						titleFont: { size: compact ? 11 : 12 },
						bodyFont: { size: compact ? 11 : 12 },
						callbacks: {
							label: (context) =>
								`${context.dataset.label}: ${formatCurrency(Number(context.parsed.y))}`
						}
					}
				},
				scales: {
					x: {
						ticks: { color: '#cbd5e1', font: { size: compact ? 10 : 12 } },
						grid: { display: false }
					},
					y: {
						ticks: {
							color: '#94a3b8',
							font: { size: compact ? 10 : 12 },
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

<div bind:this={container} class="grid grid-cols-1 gap-4 md:grid-cols-2">
	<div class="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5">
		<div class="mb-3 flex items-center justify-between">
			<h3 class="text-sm font-semibold text-slate-200">{t('Expenses by category')}</h3>
			<span class="h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_12px_rgba(167,139,250,0.8)]"
			></span>
		</div>
		<div
			class="relative h-56 sm:h-60"
			role="img"
			aria-label={t('Expenses by category chart')}
			aria-busy={!chartLibrary}
		>
			<canvas bind:this={categoryCanvas}></canvas>
			{#if !chartLibrary}
				<p class="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
					{t('Loading chart…')}
				</p>
			{/if}
		</div>
	</div>

	<div class="rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5">
		<div class="mb-3 flex items-center justify-between">
			<h3 class="text-sm font-semibold text-slate-200">{t('Income vs. expenses')}</h3>
			<span class="text-[11px] text-slate-500">{t('Overview')}</span>
		</div>
		<div
			class="relative h-56 sm:h-60"
			role="img"
			aria-label={t('Income vs. expenses chart')}
			aria-busy={!chartLibrary}
		>
			<canvas bind:this={cashflowCanvas}></canvas>
			{#if !chartLibrary}
				<p class="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
					{t('Loading chart…')}
				</p>
			{/if}
		</div>
	</div>
</div>
