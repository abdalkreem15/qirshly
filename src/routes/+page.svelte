<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { tick } from 'svelte';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import SummaryCards from '#lib/components/SummaryCards.svelte';
	import TransactionForm from '#lib/components/TransactionForm.svelte';
	import BudgetCharts from '#lib/components/BudgetCharts.svelte';
	import SavingsGoals from '#lib/components/SavingsGoals.svelte';
	import BudgetLimits from '#lib/components/BudgetLimits.svelte';
	import ReceiptField from '#lib/components/ReceiptField.svelte';
	import { getLocalization } from '#lib/i18n.js';
	import type { ReceiptSummary } from '#lib/receipts.js';
	import type { SavingsGoal, Transaction } from '#lib/server/db/schema.js';

	type TransactionWithReceipt = Transaction & { receipt: ReceiptSummary | null };

	interface PageData {
		month: string;
		transactions: TransactionWithReceipt[];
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

	const localization = getLocalization();
	const { t, formatCurrency } = localization;
	// Keep locale reactive: destructuring the getter would freeze it at its
	// initial value, so date formatters would only update after a reload.
	let locale = $derived(localization.locale);

	let netBalance = $derived(data.summary.totalIncome - data.summary.totalExpense);

	let remainingBudget = $derived(
		(data.budgets ?? []).reduce((sum, budget) => sum + budget.monthlyLimit - budget.spent, 0)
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

	let transactionDateFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			dateStyle: 'medium',
			timeZone: 'UTC'
		})
	);

	const formatTransactionDate = (date: string) =>
		transactionDateFormatter.format(new Date(`${date}T00:00:00Z`));

	// Transaction editing state
	let editingTransactionId = $state<string | null>(null);
	let editingTitle = $state('');
	let editingAmount = $state('');
	let editingType = $state<'expense' | 'income'>('expense');
	let editingCategory = $state('');
	let editingCreatingCategory = $state(false);
	let editingNewCategory = $state('');
	let editingDate = $state('');
	let editingReceipt = $state<ReceiptSummary | null>(null);
	let editingReceiptProcessing = $state(false);

	let modalElement = $state<HTMLDivElement | undefined>(undefined);
	let previousFocus: HTMLElement | null = null;

	function startEditing(transaction: TransactionWithReceipt) {
		previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

		editingTransactionId = transaction.id;
		editingTitle = transaction.title;
		editingAmount = String(transaction.amount);
		editingType = transaction.type;
		editingCategory = transaction.category;
		editingCreatingCategory = false;
		editingNewCategory = '';
		editingDate = transaction.date;
		editingReceipt = transaction.receipt;
		editingReceiptProcessing = false;
	}

	function closeEditModal() {
		editingTransactionId = null;

		requestAnimationFrame(() => {
			previousFocus?.focus();
			previousFocus = null;
		});
	}

	$effect(() => {
		if (!editingTransactionId) return;

		modalElement?.querySelector<HTMLElement>('input, select, button')?.focus();

		function onKey(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				closeEditModal();
			}

			if (event.key === 'Tab' && modalElement) {
				const focusable = Array.from(
					modalElement.querySelectorAll<HTMLElement>(
						'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
					)
				);

				if (focusable.length === 0) return;

				const first = focusable[0];
				const last = focusable[focusable.length - 1];

				if (event.shiftKey && document.activeElement === first) {
					event.preventDefault();
					last.focus();
				} else if (!event.shiftKey && document.activeElement === last) {
					event.preventDefault();
					first.focus();
				}
			}
		}

		window.addEventListener('keydown', onKey);

		return () => {
			window.removeEventListener('keydown', onKey);
		};
	});

	// Quick actions
	let quickAddType = $state<'expense' | 'income' | null>(null);
	let showAddForm = $state(false);

	function openAddTransaction(type: 'expense' | 'income') {
		quickAddType = type;
		showAddForm = true;

		// On phones the form renders below the quick actions, often outside the
		// viewport. Scroll it into view so the tap has an obvious result.
		void tick().then(() => {
			document
				.getElementById('quick-add-transaction')
				?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		});
	}

	function closeAddTransaction() {
		showAddForm = false;
		quickAddType = null;
	}
</script>

<div class="space-y-5 sm:space-y-6">
	<!-- Header -->
	<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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

			<p class="mt-2 text-sm text-slate-400">
				{t('Here’s where your money stands today.')}
			</p>
		</div>

		<p
			class="inline-flex w-fit rounded-full border border-slate-800/80 bg-slate-900/60 px-4 py-2 text-xs text-slate-400"
		>
			{todayLabel}
		</p>
	</header>

	<!-- Month selector -->
	<form class="flex flex-col gap-3 sm:flex-row sm:items-end" method="GET" action="/">
		<label class="w-full space-y-1 text-xs font-medium text-slate-400 sm:w-auto">
			<span>{t('Report month')}</span>

			<input
				type="month"
				name="month"
				value={data.month}
				class="block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 sm:w-auto"
			/>
		</label>

		<button
			type="submit"
			class="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 sm:w-auto"
		>
			{t('View report')}
		</button>
	</form>

	<!-- Error alert -->
	{#if form?.error}
		<div
			role="alert"
			class="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300"
		>
			{t(form.error)}
		</div>
	{/if}

	<!-- Financial overview -->
	<SummaryCards
		totalIncome={data.summary.totalIncome}
		totalExpense={data.summary.totalExpense}
		{netBalance}
		{remainingBudget}
	/>

	<!-- Quick Actions -->
	<section class="space-y-4 rounded-xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-6">
		<div class="mb-3 flex items-center justify-between">
			<h2 class="text-lg font-semibold text-slate-100">
				{t('Quick Actions')}
			</h2>
		</div>

		<div class="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 sm:grid-cols-3">
			<!-- Add Expense -->
			<button
				type="button"
				aria-controls="quick-add-transaction"
				aria-expanded={showAddForm && quickAddType === 'expense'}
				class="group relative flex min-w-0 cursor-pointer touch-manipulation items-center justify-start gap-3 overflow-hidden rounded-[14px] border border-slate-700/65 bg-slate-950/55 p-4 text-start text-sm font-medium text-slate-300 transition-all duration-300 ease-in-out select-none hover:-translate-y-1 hover:border-rose-400/40 hover:bg-slate-900/90 hover:text-white hover:shadow-[0_8px_30px_-12px_rgba(244,63,94,0.2)] focus-visible:outline focus-visible:outline-offset-[3px] focus-visible:outline-indigo-400 active:translate-y-0 active:scale-[0.97] active:border-slate-500 active:bg-slate-800/90 active:text-white active:shadow-inner active:duration-100 motion-reduce:transition-none motion-reduce:hover:transform-none motion-reduce:active:transform-none sm:flex-col sm:justify-center sm:gap-2.5 sm:text-center"
				onclick={() => openAddTransaction('expense')}
			>
				<span
					class="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/10 text-2xl text-rose-400 transition-all duration-300 ease-in-out group-hover:scale-[1.08] group-hover:shadow-[0_0_20px_currentColor] group-active:scale-90 group-active:duration-100 motion-reduce:transition-none motion-reduce:group-hover:transform-none motion-reduce:group-active:transform-none"
				>
					−
				</span>
				{t('Add Expense')}
			</button>

			<!-- Add Income -->
			<button
				type="button"
				aria-controls="quick-add-transaction"
				aria-expanded={showAddForm && quickAddType === 'income'}
				class="group relative flex min-w-0 cursor-pointer touch-manipulation items-center justify-start gap-3 overflow-hidden rounded-[14px] border border-slate-700/65 bg-slate-950/55 p-4 text-start text-sm font-medium text-slate-300 transition-all duration-300 ease-in-out select-none hover:-translate-y-1 hover:border-emerald-400/40 hover:bg-slate-900/90 hover:text-white hover:shadow-[0_8px_30px_-12px_rgba(16,185,129,0.2)] focus-visible:outline focus-visible:outline-offset-[3px] focus-visible:outline-indigo-400 active:translate-y-0 active:scale-[0.97] active:border-slate-500 active:bg-slate-800/90 active:text-white active:shadow-inner active:duration-100 motion-reduce:transition-none motion-reduce:hover:transform-none motion-reduce:active:transform-none sm:flex-col sm:justify-center sm:gap-2.5 sm:text-center"
				onclick={() => openAddTransaction('income')}
			>
				<span
					class="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-2xl text-emerald-400 transition-all duration-300 ease-in-out group-hover:scale-[1.08] group-hover:shadow-[0_0_20px_currentColor] group-active:scale-90 group-active:duration-100 motion-reduce:transition-none motion-reduce:group-hover:transform-none motion-reduce:group-active:transform-none"
				>
					+
				</span>
				{t('Add Income')}
			</button>

			<!-- View Transactions -->
			<a
				href={resolve('/reports#transactions')}
				class="group relative flex min-w-0 cursor-pointer touch-manipulation items-center justify-start gap-3 overflow-hidden rounded-[14px] border border-slate-700/65 bg-slate-950/55 p-4 text-start text-sm font-medium text-slate-300 no-underline transition-all duration-300 ease-in-out select-none hover:-translate-y-1 hover:border-indigo-400/40 hover:bg-slate-900/90 hover:text-white hover:shadow-[0_8px_30px_-12px_rgba(99,102,241,0.2)] focus-visible:outline focus-visible:outline-offset-[3px] focus-visible:outline-indigo-400 active:translate-y-0 active:scale-[0.97] active:border-slate-500 active:bg-slate-800/90 active:text-white active:shadow-inner active:duration-100 motion-reduce:transition-none motion-reduce:hover:transform-none motion-reduce:active:transform-none sm:flex-col sm:justify-center sm:gap-2.5 sm:text-center"
			>
				<span
					class="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-2xl text-indigo-400 transition-all duration-300 ease-in-out group-hover:scale-[1.08] group-hover:shadow-[0_0_20px_currentColor] group-active:scale-90 group-active:duration-100 motion-reduce:transition-none motion-reduce:group-hover:transform-none motion-reduce:group-active:transform-none"
				>
					↗
				</span>
				{t('View Transactions')}
			</a>

			<!-- Manage Budgets -->
			<a
				href="#budgets"
				class="group relative flex min-w-0 cursor-pointer touch-manipulation items-center justify-start gap-3 overflow-hidden rounded-[14px] border border-slate-700/65 bg-slate-950/55 p-4 text-start text-sm font-medium text-slate-300 no-underline transition-all duration-300 ease-in-out select-none hover:-translate-y-1 hover:border-indigo-400/40 hover:bg-slate-900/90 hover:text-white hover:shadow-[0_8px_30px_-12px_rgba(99,102,241,0.2)] focus-visible:outline focus-visible:outline-offset-[3px] focus-visible:outline-indigo-400 active:translate-y-0 active:scale-[0.97] active:border-slate-500 active:bg-slate-800/90 active:text-white active:shadow-inner active:duration-100 motion-reduce:transition-none motion-reduce:hover:transform-none motion-reduce:active:transform-none sm:flex-col sm:justify-center sm:gap-2.5 sm:text-center"
			>
				<span
					class="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-2xl transition-all duration-300 ease-in-out group-hover:scale-[1.08] group-hover:shadow-[0_0_20px_currentColor] group-active:scale-90 group-active:duration-100 motion-reduce:transition-none motion-reduce:group-hover:transform-none motion-reduce:group-active:transform-none"
				>
					📋
				</span>
				{t('Manage Budgets')}
			</a>

			<!-- View Reports -->
			<a
				href={resolve('/reports')}
				class="group relative flex min-w-0 cursor-pointer touch-manipulation items-center justify-start gap-3 overflow-hidden rounded-[14px] border border-slate-700/65 bg-slate-950/55 p-4 text-start text-sm font-medium text-slate-300 no-underline transition-all duration-300 ease-in-out select-none hover:-translate-y-1 hover:border-indigo-400/40 hover:bg-slate-900/90 hover:text-white hover:shadow-[0_8px_30px_-12px_rgba(99,102,241,0.2)] focus-visible:outline focus-visible:outline-offset-[3px] focus-visible:outline-indigo-400 active:translate-y-0 active:scale-[0.97] active:border-slate-500 active:bg-slate-800/90 active:text-white active:shadow-inner active:duration-100 motion-reduce:transition-none motion-reduce:hover:transform-none motion-reduce:active:transform-none min-[420px]:col-span-2 sm:col-span-2 sm:flex-col sm:justify-center sm:gap-2.5 sm:text-center"
			>
				<span
					class="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/10 text-2xl transition-all duration-300 ease-in-out group-hover:scale-[1.08] group-hover:shadow-[0_0_20px_currentColor] group-active:scale-90 group-active:duration-100 motion-reduce:transition-none motion-reduce:group-hover:transform-none motion-reduce:group-active:transform-none"
				>
					📊
				</span>
				{t('View Reports')}
			</a>
		</div>

		<div id="quick-add-transaction" class="scroll-mt-24" class:mt-4={showAddForm && quickAddType}>
			{#if showAddForm && quickAddType}
				<TransactionForm {categories} defaultType={quickAddType} />

				<button
					type="button"
					class="mt-3 cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800 hover:text-white"
					onclick={closeAddTransaction}
				>
					{t('Close')}
				</button>
			{/if}
		</div>
	</section>

	<!-- Main dashboard grid -->
	<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(18rem,1fr)]">
		<!-- Recent Transactions -->
		<section
			id="transactions"
			class="min-w-0 scroll-mt-24 overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5 lg:col-start-1 lg:row-start-1"
		>
			<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
				<h2 class="text-lg font-semibold text-slate-100">
					{t('Recent transactions')}
				</h2>

				{#if data.transactions.length > 0}
					<a
						href={resolve('/reports#transactions')}
						class="cursor-pointer rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-white"
					>
						{t('View all transactions')}
					</a>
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

					<p class="text-sm font-medium text-slate-300">
						{t('No transactions yet')}
					</p>

					<p class="mt-1 text-xs text-slate-500">
						{t('Add your first transaction to start tracking.')}
					</p>
				</div>
			{:else}
				<div class="divide-y divide-slate-800">
					{#each data.transactions as tx (tx.id)}
						<div
							class="group flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
						>
							<div class="flex min-w-0 flex-1 items-center gap-3">
								<span
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl {tx.type ===
									'income'
										? 'bg-emerald-500/10 text-emerald-400'
										: 'bg-rose-500/10 text-rose-400'}"
								>
									{tx.type === 'income' ? '+' : '-'}
								</span>

								<div class="min-w-0">
									<p class="truncate font-medium text-slate-100">
										{tx.title}
									</p>

									<div
										class="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400"
									>
										<span class="truncate">
											{t(tx.category)} • {formatTransactionDate(tx.date)}
										</span>

										{#if tx.receipt}
											<a
												href={resolve('/transactions/[id]/receipt', { id: tx.id })}
												target="_blank"
												rel="noreferrer"
												aria-label={`${t('View receipt')}: ${tx.title}`}
												class="inline-flex shrink-0 items-center gap-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-300 transition hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-indigo-200"
											>
												<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-3 w-3">
													<path
														d="M21 12.5 12.5 21a5 5 0 0 1-7-7l8-8a3.5 3.5 0 0 1 5 5l-8 8a2 2 0 0 1-3-3l7-7"
														stroke="currentColor"
														stroke-width="1.7"
														stroke-linecap="round"
														stroke-linejoin="round"
													/>
												</svg>
												{t('Receipt')}
											</a>
										{/if}
									</div>
								</div>
							</div>

							<div
								class="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-3"
							>
								<span
									class="shrink-0 font-semibold {tx.type === 'income'
										? 'text-emerald-400'
										: 'text-rose-400'}"
								>
									{tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
								</span>

								<div class="flex shrink-0 items-center gap-1">
									<button
										type="button"
										aria-label={`${t('Edit')} ${tx.title}`}
										class="cursor-pointer rounded-lg px-3 py-2 text-xs text-slate-400 transition hover:bg-indigo-500/10 hover:text-indigo-300 sm:px-2.5 sm:py-1.5"
										onclick={() => startEditing(tx)}
									>
										{t('Edit')}
									</button>

									<form method="POST" action="?/deleteTransaction" use:enhance>
										<input type="hidden" name="id" value={tx.id} />

										<button
											type="submit"
											aria-label={`${t('Delete')} ${tx.title}`}
											class="cursor-pointer rounded-lg px-3 py-2 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300 sm:px-2.5 sm:py-1.5"
										>
											{t('Delete')}
										</button>
									</form>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<!-- Budgets and Savings -->
		<div id="budgets" class="min-w-0 scroll-mt-24 space-y-6 lg:col-start-2 lg:row-start-1">
			<BudgetLimits budgets={data.budgets} {categories} />
			<SavingsGoals goals={data.goals} />
		</div>

		<!-- Spending Overview -->
		<div class="min-w-0 lg:col-span-2 lg:row-start-2">
			<BudgetCharts
				transactions={data.transactions}
				totalIncome={data.summary.totalIncome}
				totalExpense={data.summary.totalExpense}
			/>
		</div>
	</div>

	<!-- Edit Transaction Modal -->
	{#if editingTransactionId}
		<div class="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
			<button
				type="button"
				class="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
				aria-label={t('Close')}
				onclick={closeEditModal}
			></button>

			<div
				bind:this={modalElement}
				tabindex="-1"
				class="relative z-10 max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl border border-slate-800 bg-slate-950 px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[90vh] sm:rounded-xl sm:p-6"
				role="dialog"
				aria-modal="true"
				aria-labelledby="edit-transaction-title"
			>
				<div class="mb-4 flex items-center justify-between">
					<h2 id="edit-transaction-title" class="text-lg font-semibold text-slate-100">
						{t('Edit Transaction')}
					</h2>

					<button
						type="button"
						class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
						aria-label={t('Close')}
						onclick={closeEditModal}
					>
						<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-5 w-5">
							<path
								d="M6 6 12 12M12 6 6 12"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
							/>
						</svg>
					</button>
				</div>

				<form
					method="POST"
					action="?/updateTransaction"
					enctype="multipart/form-data"
					use:enhance={() => {
						return async ({ result, update }) => {
							if (result.type === 'success') {
								closeEditModal();
							}

							await update();
						};
					}}
					class="space-y-3"
				>
					<input type="hidden" name="id" value={editingTransactionId} />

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

					<ReceiptField
						existingReceipt={editingReceipt}
						transactionId={editingTransactionId}
						bind:processing={editingReceiptProcessing}
					/>

					<div class="grid grid-cols-2 gap-2 pt-1 sm:flex sm:justify-end">
						<button
							type="button"
							class="min-h-11 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 sm:min-h-0"
							onclick={closeEditModal}
						>
							{t('Cancel')}
						</button>

						<button
							type="submit"
							disabled={editingReceiptProcessing}
							class="min-h-11 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 sm:min-h-0"
						>
							{editingReceiptProcessing ? t('Preparing image…') : t('Update Transaction')}
						</button>
					</div>
				</form>
			</div>
		</div>
	{/if}
</div>
