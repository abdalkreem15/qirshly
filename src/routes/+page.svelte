<script lang="ts">
	import { enhance } from '$app/forms';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import SummaryCards from '#lib/components/SummaryCards.svelte';
	import TransactionForm from '#lib/components/TransactionForm.svelte';
	import BudgetCharts from '#lib/components/BudgetCharts.svelte';
	import SavingsGoals from '#lib/components/SavingsGoals.svelte';
	import BudgetLimits from '#lib/components/BudgetLimits.svelte';
	import { getLocalization } from '#lib/i18n.js';
	import type { SavingsGoal, Transaction } from '#lib/server/db/schema.js';

	interface PageData {
		month: string;
		transactions: Transaction[];
		summary: {
			totalIncome: number;
			totalExpense: number;
		};
		goals: SavingsGoal[];
		budgets: {
			id: string;
			category: string;
			monthlyLimit: number;
			spent: number;
		}[];
	}

	interface ActionFormResult {
		error?: string;
		success?: boolean;
	}

	let { data, form }: { data: PageData; form: ActionFormResult | null } = $props();
	const { t, locale, formatCurrency } = getLocalization();

	let totalSaved = $derived(
		(data.goals ?? []).reduce((sum: number, goal: SavingsGoal) => sum + goal.savedAmount, 0)
	);
	let categories = $derived(
		Array.from(
			new Set([
				'General',
				...data.transactions.map((transaction) => transaction.category),
				...data.budgets.map((budget) => budget.category)
			])
		).sort((a, b) => a.localeCompare(b))
	);

	let todayLabel = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			weekday: 'long',
			month: 'long',
			day: 'numeric'
		}).format(new Date())
	);
	let editingTransactionId = $state<string | null>(null);
	let editingTitle = $state('');
	let editingAmount = $state('');
	let editingType = $state<'expense' | 'income'>('expense');
	let editingCategory = $state('');
	let editingCreatingCategory = $state(false);
	let editingNewCategory = $state('');
	let editingDate = $state('');

	function startEditing(transaction: Transaction) {
		editingTransactionId = transaction.id;
		editingTitle = transaction.title;
		editingAmount = String(transaction.amount);
		editingType = transaction.type;
		editingCategory = transaction.category;
		editingCreatingCategory = false;
		editingNewCategory = '';
		editingDate = transaction.date;
	}
</script>

<div class="space-y-6">
	<header class="flex items-end justify-between gap-4">
		<div>
			<p
				class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-indigo-300 uppercase"
			>
				<span class="h-px w-5 bg-indigo-400"></span>
				{t('Overview')}
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-white sm:text-[40px] sm:leading-tight">
				{t('Good to see you')}
			</h1>
			<p class="mt-2 text-sm text-slate-400">{t('Here’s where your money stands today.')}</p>
		</div>
		<p
			class="hidden rounded-full border border-slate-800/80 bg-slate-900/60 px-4 py-2 text-xs text-slate-400 sm:block"
		>
			{todayLabel}
		</p>
	</header>

	<form class="flex items-end gap-3" method="GET" action="/">
		<input type="hidden" name="month" value={data.month} />
		<label class="space-y-1 text-xs font-medium text-slate-400">
			<span>{t('Report month')}</span>
			<input
				type="month"
				name="month"
				value={data.month}
				class="block rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
			/>
		</label>
		<button
			type="submit"
			class="cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500"
		>
			{t('View report')}
		</button>
	</form>

	{#if form?.error}
		<div
			role="alert"
			class="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
		>
			{t(form.error)}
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
			<TransactionForm {categories} />
			<BudgetLimits budgets={data.budgets} {categories} />
			<SavingsGoals goals={data.goals} />
		</div>

		<section
			class="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 lg:col-span-2"
		>
			<div class="mb-2 flex items-center justify-between">
				<h2 class="text-lg font-semibold text-slate-100">{t('Recent transactions')}</h2>
				{#if data.transactions.length > 0}
					<span class="rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-400">
						{data.transactions.length}
						{t('total')}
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
					<p class="text-sm font-medium text-slate-300">{t('No transactions yet')}</p>
					<p class="mt-1 text-xs text-slate-500">
						{t('Add your first transaction to start tracking.')}
					</p>
				</div>
			{:else}
				<div class="divide-y divide-slate-800">
					{#each data.transactions as tx (tx.id)}
						{#if editingTransactionId === tx.id}
							<form
								method="POST"
								action="?/updateTransaction"
								use:enhance={() => {
									return async ({ result, update }) => {
										if (result.type === 'success') editingTransactionId = null;
										await update();
									};
								}}
								class="space-y-3 py-4"
							>
								<input type="hidden" name="id" value={tx.id} />
								<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
									<label class="block text-sm text-slate-300">
										{t('Title')}
										<input
											type="text"
											name="title"
											bind:value={editingTitle}
											required
											maxlength="120"
											class="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
										/>
									</label>
									<label class="block text-sm text-slate-300">
										{t('Amount')}
										<input
											type="number"
											name="amount"
											bind:value={editingAmount}
											min="0.01"
											step="0.01"
											max="1000000000"
											required
											class="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
										/>
									</label>
									<label class="block text-sm text-slate-300">
										{t('Type')}
										<select
											name="type"
											bind:value={editingType}
											class="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
										>
											<option value="expense">{t('Expense')}</option>
											<option value="income">{t('Income')}</option>
										</select>
									</label>
									<CategoryField
										{categories}
										bind:category={editingCategory}
										bind:creatingCategory={editingCreatingCategory}
										bind:newCategory={editingNewCategory}
									/>
									<label class="block text-sm text-slate-300 sm:col-span-2">
										{t('Date')}
										<input
											type="date"
											name="date"
											bind:value={editingDate}
											required
											class="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
										/>
									</label>
								</div>
								<div class="flex justify-end gap-2">
									<button
										type="button"
										class="cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800"
										onclick={() => (editingTransactionId = null)}
									>
										{t('Cancel')}
									</button>
									<button
										type="submit"
										class="cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500"
									>
										{t('Update Transaction')}
									</button>
								</div>
							</form>
						{:else}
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
											{t(tx.category)} • {tx.date}
										</p>
									</div>
								</div>

								<div class="flex items-center gap-3">
									<span
										class="font-semibold {tx.type === 'income'
											? 'text-emerald-400'
											: 'text-rose-400'}"
									>
										{tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
									</span>
									<button
										type="button"
										aria-label="{t('Edit')} {tx.title}"
										class="cursor-pointer rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-indigo-500/10 hover:text-indigo-300"
										onclick={() => startEditing(tx)}
									>
										{t('Edit')}
									</button>

									<form method="POST" action="?/deleteTransaction" use:enhance>
										<input type="hidden" name="id" value={tx.id} />
										<button
											type="submit"
											aria-label="{t('Delete')} {tx.title}"
											class="cursor-pointer rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
										>
											{t('Delete')}
										</button>
									</form>
								</div>
							</div>
						{/if}
					{/each}
				</div>
			{/if}
		</section>
	</div>
</div>
