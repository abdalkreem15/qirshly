<script lang="ts">
	interface Props {
		totalIncome: number;
		totalExpense: number;
		totalSaved: number;
	}

	let { totalIncome, totalExpense, totalSaved }: Props = $props();

	let netBalance = $derived(totalIncome - totalExpense);

	const formatMoney = (val: number) =>
		new Intl.NumberFormat('en-US', {
			minimumFractionDigits: 2,
			maximumFractionDigits: 2
		}).format(val);
</script>

<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
	<div
		class="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5 transition duration-300 hover:-translate-y-1 hover:border-emerald-500/25"
	>
		<div class="absolute -right-8 -bottom-10 h-24 w-24 rounded-full bg-emerald-500/5 blur-xl"></div>
		<div class="flex items-center justify-between">
			<p class="text-xs font-medium tracking-wider text-slate-400 uppercase">Total Income</p>
			<span
				class="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-sm text-emerald-400"
			>
				↗
			</span>
		</div>
		<p class="mt-3 text-2xl font-bold text-emerald-400">+${formatMoney(totalIncome)}</p>
	</div>

	<div
		class="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5 transition duration-300 hover:-translate-y-1 hover:border-rose-500/25"
	>
		<div class="absolute -right-8 -bottom-10 h-24 w-24 rounded-full bg-rose-500/5 blur-xl"></div>
		<div class="flex items-center justify-between">
			<p class="text-xs font-medium tracking-wider text-slate-400 uppercase">Total Expenses</p>
			<span
				class="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/10 text-sm text-rose-400"
			>
				↘
			</span>
		</div>
		<p class="mt-3 text-2xl font-bold text-rose-400">-${formatMoney(totalExpense)}</p>
	</div>

	<div
		class="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5 transition duration-300 hover:-translate-y-1 hover:border-sky-500/25"
	>
		<div class="absolute -right-8 -bottom-10 h-24 w-24 rounded-full bg-sky-500/5 blur-xl"></div>
		<div class="flex items-center justify-between">
			<p class="text-xs font-medium tracking-wider text-slate-400 uppercase">Net Balance</p>
			<span
				class="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/10 text-sm text-sky-400"
			>
				=
			</span>
		</div>
		<p class="mt-3 text-2xl font-bold {netBalance >= 0 ? 'text-sky-400' : 'text-amber-400'}">
			{netBalance < 0 ? '-' : ''}${formatMoney(Math.abs(netBalance))}
		</p>
	</div>

	<div
		class="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/65 p-5 shadow-xl shadow-black/5 transition duration-300 hover:-translate-y-1 hover:border-indigo-500/25"
	>
		<div class="absolute -right-8 -bottom-10 h-24 w-24 rounded-full bg-indigo-500/5 blur-xl"></div>
		<div class="flex items-center justify-between">
			<p class="text-xs font-medium tracking-wider text-slate-400 uppercase">Total Saved</p>
			<span
				class="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-sm text-indigo-400"
			>
				◆
			</span>
		</div>
		<p class="mt-3 text-2xl font-bold text-indigo-400">${formatMoney(totalSaved)}</p>
	</div>
</div>
