<script lang="ts">
	import { enhance } from '$app/forms';
	import SummaryCards from '#lib/components/SummaryCards.svelte';
	import TransactionForm from '#lib/components/TransactionForm.svelte';
	import BudgetCharts from '#lib/components/BudgetCharts.svelte';
	import SavingsGoals from '#lib/components/SavingsGoals.svelte';
	import type { SavingsGoal, Transaction } from '#lib/server/db/schema.js';

	interface PageData {
		transactions: Transaction[];
		summary: {
			totalIncome: number;
			totalExpense: number;
		};
		goals: SavingsGoal[];
	}

	interface ActionFormResult {
		error?: string;
		success?: boolean;
	}

	let { data, form }: { data: PageData; form: ActionFormResult | null } = $props();

	let totalSaved = $derived(
		(data.goals ?? []).reduce((sum: number, goal: SavingsGoal) => sum + goal.savedAmount, 0)
	);

	const todayLabel = new Intl.DateTimeFormat('en-US', {
		weekday: 'long',
		month: 'long',
		day: 'numeric'
	}).format(new Date());
</script>

<div class="space-y-6">
	<header class="flex items-end justify-between gap-4">
		<div>
			<p class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-indigo-300 uppercase">
				<span class="h-px w-5 bg-indigo-400"></span>
				Overview
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-white sm:text-[40px] sm:leading-tight">Good to see you</h1>
			<p class="mt-2 text-sm text-slate-400">Here’s where your money stands today.</p>
		</div>
		<p class="hidden rounded-full border border-slate-800/80 bg-slate-900/60 px-4 py-2 text-xs text-slate-400 sm:block">
			{todayLabel}
		</p>
	</header>

	{#if form?.error}
		<div
			role="alert"
			class="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
		>
			{form.error}
		</div>
	{/if}

	<SummaryCards
		totalIncome={data.summary.totalIncome}
		totalExpense={data.summary.totalExpense}
		{totalSaved}
	/>

	<BudgetCharts
		transactions={data.transactions}
		totalIncome={data.summary.totalIncome}
		totalExpense={data.summary.totalExpense}
	/>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
		<div class="space-y-6 lg:col-span-1">
			<TransactionForm />
			<SavingsGoals goals={data.goals} />
		</div>

		<section
			class="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 lg:col-span-2"
		>
			<div class="mb-2 flex items-center justify-between">
				<h2 class="text-lg font-semibold text-slate-100">Recent transactions</h2>
				{#if data.transactions.length > 0}
					<span class="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-400">
						{data.transactions.length} total
					</span>
				{/if}
			</div>

			{#if data.transactions.length === 0}
				<div
					class="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 text-center"
				>
					<div
						class="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-800 text-slate-400"
					>
						+
					</div>
					<p class="text-sm font-medium text-slate-300">No transactions yet</p>
					<p class="mt-1 text-xs text-slate-500">Add your first transaction to start tracking.</p>
				</div>
			{:else}
				<div class="divide-y divide-slate-800">
					{#each data.transactions as tx (tx.id)}
						<div class="group flex items-center justify-between gap-4 py-3.5">
							<div class="flex min-w-0 items-center gap-3">
								<span
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl {tx.type ===
									'income'
										? 'bg-emerald-500/10 text-emerald-400'
										: 'bg-rose-500/10 text-rose-400'}"
								>
									{tx.type === 'income' ? '+' : '-'}
								</span>
								<div class="min-w-0">
									<p class="truncate font-medium text-slate-100">{tx.title}</p>
									<p class="text-xs text-slate-400">
										{tx.category} • {tx.date}
									</p>
								</div>
							</div>

							<div class="flex items-center gap-3">
								<span
									class="font-semibold {tx.type === 'income'
										? 'text-emerald-400'
										: 'text-rose-400'}"
								>
									{tx.type === 'income' ? '+' : '-'}${tx.amount.toFixed(2)}
								</span>

								<form method="POST" action="?/deleteTransaction" use:enhance>
									<input type="hidden" name="id" value={tx.id} />
									<button
										type="submit"
										aria-label="Delete {tx.title}"
										class="cursor-pointer rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
									>
										Delete
									</button>
								</form>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>
	</div>
</div>
