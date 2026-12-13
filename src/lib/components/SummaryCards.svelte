<script lang="ts">
	import { getLocalization } from '#lib/i18n.js';

	interface Props {
		totalIncome: number;
		totalExpense: number;
		netBalance: number;
		remainingBudget: number;
	}

	let { totalIncome, totalExpense, netBalance, remainingBudget }: Props = $props();
	const { t, formatCurrency } = getLocalization();
</script>

<div class="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-4 lg:grid-cols-4">
	<!-- Net Balance -->
	<div
		class="glow-card group relative isolate overflow-hidden rounded-2xl border border-sky-500/15 bg-slate-900/80 p-4 transition-all duration-500 hover:-translate-y-1 hover:border-sky-400/40 hover:bg-slate-900 sm:p-5"
	>
		<div class="glow glow-sky"></div>
		<div class="glow-line bg-sky-400"></div>

		<div class="relative z-10 flex items-center justify-between">
			<p class="text-[11px] font-medium tracking-wider text-slate-400 uppercase sm:text-xs">
				{t('Net Balance')}
			</p>
			<span class="icon-box bg-sky-500/10 text-sky-400 ring-1 ring-sky-400/20"> = </span>
		</div>

		<p
			class="relative z-10 mt-3 text-lg font-bold tracking-tight wrap-break-word tabular-nums sm:mt-4 sm:text-2xl {netBalance >=
			0
				? 'text-sky-400'
				: 'text-rose-400'}"
		>
			{netBalance < 0 ? '-' : ''}{formatCurrency(Math.abs(netBalance))}
		</p>

		<div class="relative z-10 mt-3 h-1 overflow-hidden rounded-full bg-slate-800 sm:mt-4">
			<div
				class="h-full w-2/3 rounded-full bg-sky-400 shadow-[0_0_12px_2px_rgba(56,189,248,0.6)] transition-all duration-700 group-hover:w-full"
			></div>
		</div>
	</div>

	<!-- Total Income -->
	<div
		class="glow-card group relative isolate overflow-hidden rounded-2xl border border-emerald-500/15 bg-slate-900/80 p-4 transition-all duration-500 hover:-translate-y-1 hover:border-emerald-400/40 hover:bg-slate-900 sm:p-5"
	>
		<div class="glow glow-emerald"></div>
		<div class="glow-line bg-emerald-400"></div>

		<div class="relative z-10 flex items-center justify-between">
			<p class="text-[11px] font-medium tracking-wider text-slate-400 uppercase sm:text-xs">
				{t('Total Income')}
			</p>
			<span class="icon-box bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-400/20">
				↗
			</span>
		</div>

		<p
			class="relative z-10 mt-3 text-lg font-bold tracking-tight wrap-break-word text-emerald-400 tabular-nums sm:mt-4 sm:text-2xl"
		>
			+{formatCurrency(totalIncome)}
		</p>

		<div class="relative z-10 mt-3 h-1 overflow-hidden rounded-full bg-slate-800 sm:mt-4">
			<div
				class="h-full w-2/3 rounded-full bg-emerald-400 shadow-[0_0_12px_2px_rgba(52,211,153,0.6)] transition-all duration-700 group-hover:w-full"
			></div>
		</div>
	</div>

	<!-- Total Expenses -->
	<div
		class="glow-card group relative isolate overflow-hidden rounded-2xl border border-rose-500/15 bg-slate-900/80 p-4 transition-all duration-500 hover:-translate-y-1 hover:border-rose-400/40 hover:bg-slate-900 sm:p-5"
	>
		<div class="glow glow-rose"></div>
		<div class="glow-line bg-rose-400"></div>

		<div class="relative z-10 flex items-center justify-between">
			<p class="text-[11px] font-medium tracking-wider text-slate-400 uppercase sm:text-xs">
				{t('Total Expenses')}
			</p>
			<span class="icon-box bg-rose-500/10 text-rose-400 ring-1 ring-rose-400/20"> ↘ </span>
		</div>

		<p
			class="relative z-10 mt-3 text-lg font-bold tracking-tight wrap-break-word text-rose-400 tabular-nums sm:mt-4 sm:text-2xl"
		>
			-{formatCurrency(totalExpense)}
		</p>

		<div class="relative z-10 mt-3 h-1 overflow-hidden rounded-full bg-slate-800 sm:mt-4">
			<div
				class="h-full w-2/3 rounded-full bg-rose-400 shadow-[0_0_12px_2px_rgba(251,113,133,0.6)] transition-all duration-700 group-hover:w-full"
			></div>
		</div>
	</div>

	<!-- Remaining Budget -->
	<div
		class="glow-card group relative isolate overflow-hidden rounded-2xl border border-indigo-500/15 bg-slate-900/80 p-4 transition-all duration-500 hover:-translate-y-1 hover:border-indigo-400/40 hover:bg-slate-900 sm:p-5"
	>
		<div class="glow glow-indigo"></div>
		<div class="glow-line bg-indigo-400"></div>

		<div class="relative z-10 flex items-center justify-between">
			<p class="text-[11px] font-medium tracking-wider text-slate-400 uppercase sm:text-xs">
				{t('Remaining Monthly Budget')}
			</p>
			<span class="icon-box bg-indigo-500/10 text-indigo-400 ring-1 ring-indigo-400/20"> ◆ </span>
		</div>

		<p
			class="relative z-10 mt-3 text-lg font-bold tracking-tight wrap-break-word tabular-nums sm:mt-4 sm:text-2xl {remainingBudget >=
			0
				? 'text-indigo-400'
				: 'text-rose-400'}"
		>
			{remainingBudget < 0 ? '-' : ''}{formatCurrency(Math.abs(remainingBudget))}
		</p>

		<div class="relative z-10 mt-3 h-1 overflow-hidden rounded-full bg-slate-800 sm:mt-4">
			<div
				class="h-full w-2/3 rounded-full bg-indigo-400 shadow-[0_0_12px_2px_rgba(129,140,248,0.6)] transition-all duration-700 group-hover:w-full"
			></div>
		</div>
	</div>
</div>

<style>
	.glow-card {
		transition:
			transform 350ms ease,
			border-color 350ms ease,
			background-color 350ms ease,
			box-shadow 350ms ease;
	}

	.glow {
		position: absolute;
		width: 180px;
		height: 180px;
		top: -100px;
		right: -80px;
		left: auto;
		border-radius: 50%;
		filter: blur(55px);
		opacity: 0.12;
		pointer-events: none;
		transition:
			opacity 500ms ease,
			transform 700ms ease;
	}

	:global(:dir(rtl)) .glow {
		left: -80px;
		right: auto;
	}

	.glow-card:hover .glow {
		opacity: 0.38;
		transform: scale(1.4) translate(-10px, 10px);
	}

	:global(:dir(rtl)) .glow-card:hover .glow {
		transform: scale(1.4) translate(10px, 10px);
	}

	.glow-sky {
		background: #38bdf8;
	}

	.glow-emerald {
		background: #34d399;
	}

	.glow-rose {
		background: #fb7185;
	}

	.glow-indigo {
		background: #818cf8;
	}

	.glow-line {
		position: absolute;
		top: 0;
		left: 15%;
		right: 15%;
		height: 1px;
		opacity: 0.25;
		filter: blur(1px);
		transition:
			opacity 400ms ease,
			left 400ms ease,
			right 400ms ease;
	}

	.glow-card:hover .glow-line {
		left: 5%;
		right: 5%;
		opacity: 0.9;
	}

	.icon-box {
		display: flex;
		width: 34px;
		height: 34px;
		align-items: center;
		justify-content: center;
		border-radius: 10px;
		font-size: 15px;
		transition:
			transform 350ms ease,
			box-shadow 350ms ease;
	}

	.glow-card:hover .icon-box {
		transform: scale(1.1) rotate(-5deg);
		box-shadow: 0 0 18px currentColor;
	}

	@media (prefers-reduced-motion: reduce) {
		.glow-card,
		.glow,
		.glow-line,
		.icon-box {
			transition: none !important;
		}

		.glow-card:hover {
			transform: none;
		}
	}
</style>
