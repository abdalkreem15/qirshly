<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { onDestroy, tick } from 'svelte';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import BudgetCharts from '#lib/components/BudgetCharts.svelte';
	import BudgetLimits from '#lib/components/BudgetLimits.svelte';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import Money from '#lib/components/Money.svelte';
	import ReceiptField from '#lib/components/ReceiptField.svelte';
	import SavingsGoals from '#lib/components/SavingsGoals.svelte';
	import SummaryCards from '#lib/components/SummaryCards.svelte';
	import TransactionForm from '#lib/components/TransactionForm.svelte';
	import { transactionArrow } from '#lib/icons.js';
	import { getLocalization } from '#lib/i18n.js';
	import type { ReceiptSummary } from '#lib/receipts.js';
	import type { SavingsGoal, Transaction } from '#lib/server/db/schema.js';

	type TransactionWithReceipt = Transaction & { receipt: ReceiptSummary | null };

	interface PageData {
		month: string;
		today: string;
		timezone: string;
		transactions: TransactionWithReceipt[];
		categories: string[];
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
		expenseByCategory: { category: string; amount: number }[];
	}

	type ReceiptStatus = 'attached' | 'removed' | 'none';

	interface ActionFormResult {
		error?: string;
		success?: boolean;
		receiptStatus?: ReceiptStatus;
	}

	let { data, form }: { data: PageData; form: ActionFormResult | null } = $props();

	const localization = getLocalization();
	const { t } = localization;
	// Keep locale reactive: destructuring the getter would freeze it at its
	// initial value, so date formatters would only update after a reload.
	let locale = $derived(localization.locale);

	let netBalance = $derived(data.summary.totalIncome - data.summary.totalExpense);

	let remainingBudget = $derived(
		(data.budgets ?? []).reduce((sum, budget) => sum + budget.monthlyLimit - budget.spent, 0)
	);

	let categories = $derived(
		data.categories.length > 0
			? Array.from(new Set(['General', ...data.categories])).sort((a, b) => a.localeCompare(b))
			: ['General']
	);

	let todayLabel = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			weekday: 'long',
			month: 'long',
			day: 'numeric',
			timeZone: data.timezone
		}).format(new Date())
	);

	let selectedMonthIsCurrent = $derived(data.month === data.today.slice(0, 7));
	let defaultTransactionDate = $derived(selectedMonthIsCurrent ? data.today : `${data.month}-01`);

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
	let editingSubmitting = $state(false);
	let editingDeleting = $state(false);
	let confirmingDelete = $state(false);
	let editingError = $state('');
	let toastMessage = $state('');
	let toastTimer: ReturnType<typeof setTimeout> | undefined;

	function showToast(message: string) {
		toastMessage = message;
		clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toastMessage = ''), 5000);
	}

	onDestroy(() => clearTimeout(toastTimer));

	let panelElement = $state<HTMLDivElement | undefined>(undefined);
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
		editingSubmitting = false;
		editingDeleting = false;
		confirmingDelete = false;
		editingError = '';
	}

	function closeEditPanel() {
		editingTransactionId = null;
		confirmingDelete = false;
		editingSubmitting = false;
		editingDeleting = false;
		editingError = '';

		requestAnimationFrame(() => {
			previousFocus?.focus();
			previousFocus = null;
		});
	}

	$effect(() => {
		if (!editingTransactionId) return;

		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		panelElement?.querySelector<HTMLElement>('[data-autofocus]')?.focus();

		function onKey(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				closeEditPanel();
			}

			if (event.key === 'Tab' && panelElement) {
				const focusable = Array.from(
					panelElement.querySelectorAll<HTMLElement>(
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
			document.body.style.overflow = previousOverflow;
		};
	});

	// Quick composer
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
	<header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
		<div>
			<p class="kicker flex items-center gap-2">
				<span class="h-px w-5 bg-[var(--accent)]" aria-hidden="true"></span>
				{t('Overview')}
			</p>

			<h1 class="display-title mt-2">{t('Good to see you')}</h1>

			<p class="lede mt-2">{t('Here’s where your money stands today.')}</p>
		</div>

		<p
			class="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-xs text-[var(--ink-2)]"
		>
			<AppIcon name="calendar" class="h-3.5 w-3.5 text-[var(--muted)]" />
			{todayLabel}
		</p>
	</header>

	<div
		class="flex flex-col gap-4 border-y border-[var(--line)] py-4 sm:flex-row sm:items-end sm:justify-between"
	>
		<form class="flex flex-wrap items-end gap-2" method="GET" action="/">
			<label class="block">
				<span class="field-label">{t('Report month')}</span>
				<input type="month" name="month" value={data.month} class="field w-auto" />
			</label>

			<button type="submit" class="btn btn-secondary">
				{t('View report')}
			</button>
		</form>

		<div class="flex flex-wrap items-center gap-2">
			<button
				type="button"
				aria-controls="quick-add-transaction"
				aria-expanded={showAddForm && quickAddType === 'expense'}
				class="btn btn-danger"
				onclick={() => openAddTransaction('expense')}
			>
				<AppIcon name="minus" class="h-4 w-4" />
				{t('Add Expense')}
			</button>

			<button
				type="button"
				aria-controls="quick-add-transaction"
				aria-expanded={showAddForm && quickAddType === 'income'}
				class="btn btn-income"
				onclick={() => openAddTransaction('income')}
			>
				<AppIcon name="plus" class="h-4 w-4" />
				{t('Add Income')}
			</button>
		</div>
	</div>

	{#if form?.error}
		<div role="alert" class="notice notice-error">
			<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
			<p>{t(form.error)}</p>
		</div>
	{:else if form?.success}
		<div role="status" class="notice notice-success">
			<AppIcon name="check" class="mt-0.5 h-4 w-4 shrink-0" />
			<p>
				{form.receiptStatus === 'attached'
					? t('Saved with receipt attached.')
					: form.receiptStatus === 'removed'
						? t('Receipt removed.')
						: t('Changes saved.')}
			</p>
		</div>
	{/if}

	<SummaryCards
		totalIncome={data.summary.totalIncome}
		totalExpense={data.summary.totalExpense}
		{netBalance}
		{remainingBudget}
	/>

	<div id="quick-add-transaction" class="scroll-mt-24">
		{#if showAddForm && quickAddType}
			<TransactionForm
				{categories}
				timezone={data.timezone}
				defaultDate={defaultTransactionDate}
				defaultType={quickAddType}
				onCancel={closeAddTransaction}
			/>
		{/if}
	</div>

	<div class="flex flex-wrap items-center gap-x-1 gap-y-2">
		<a href={resolve('/reports#transactions')} class="btn btn-ghost btn-sm">
			<AppIcon name="list" class="h-4 w-4" />
			{t('View Transactions')}
		</a>
		<a href="#budgets" class="btn btn-ghost btn-sm">
			<AppIcon name="target" class="h-4 w-4" />
			{t('Manage Budgets')}
		</a>
		<a href={resolve('/reports')} class="btn btn-ghost btn-sm">
			<AppIcon name="reports" class="h-4 w-4" />
			{t('View Reports')}
		</a>
	</div>

	<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.75fr)_minmax(19rem,1fr)]">
		<section
			id="transactions"
			class="panel-flush min-w-0 scroll-mt-24 lg:col-start-1 lg:row-start-1"
		>
			<div
				class="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-4 sm:px-5"
			>
				<div class="flex min-w-0 items-center gap-2.5">
					<h2 class="section-title text-xl">{t('Recent transactions')}</h2>
					{#if data.transactions.length > 0}
						<span class="count-badge">{data.transactions.length}</span>
					{/if}
				</div>

				{#if data.transactions.length > 0}
					<a href={resolve('/reports#transactions')} class="link text-xs">
						{t('View all transactions')}
					</a>
				{/if}
			</div>

			{#if data.transactions.length === 0}
				<div class="flex min-h-56 flex-col items-center justify-center px-5 py-8 text-center">
					<span
						class="mb-3 grid h-11 w-11 place-items-center rounded-full bg-[var(--inset)] text-[var(--muted)]"
					>
						<AppIcon name="plus" class="h-5 w-5" />
					</span>

					<p class="text-sm font-semibold text-[var(--ink)]">
						{t('No transactions yet')}
					</p>

					<p class="mt-1 max-w-xs text-xs leading-relaxed text-[var(--muted)]">
						{t('Add your first transaction to start tracking.')}
					</p>
				</div>
			{:else}
				<ul class="divide-y divide-[var(--line)]">
					{#each data.transactions as tx (tx.id)}
						<li
							class="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-5"
						>
							<div class="flex min-w-0 items-start gap-3">
								<span
									class="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg {tx.type ===
									'income'
										? 'bg-[var(--income-soft)] text-[var(--income)]'
										: 'bg-[var(--expense-soft)] text-[var(--expense)]'}"
									aria-hidden="true"
								>
									<AppIcon name={transactionArrow(tx.type)} class="h-4 w-4" />
								</span>

								<div class="min-w-0">
									<p class="text-sm font-semibold break-words text-[var(--ink)]">
										{tx.title}
									</p>

									<div
										class="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)]"
									>
										<span class="min-w-0 break-words">
											{t(tx.category)} ·
											<span class="tabular-nums">{formatTransactionDate(tx.date)}</span>
										</span>

										{#if tx.receipt}
											<a
												href={resolve('/transactions/[id]/receipt', { id: tx.id })}
												target="_blank"
												rel="noreferrer"
												aria-label={`${t('View receipt')}: ${tx.title}`}
												class="badge badge-primary no-underline hover:underline"
											>
												<AppIcon name="paperclip" class="h-3 w-3" />
												{t('Receipt')}
											</a>
										{/if}
									</div>
								</div>
							</div>

							<div
								class="flex flex-wrap items-center justify-between gap-2 ps-12 sm:justify-end sm:ps-0"
							>
								<Money
									amount={tx.amount}
									sign={tx.type === 'income' ? 'income' : 'expense'}
									class="text-sm font-semibold {tx.type === 'income'
										? 'text-[var(--income)]'
										: 'text-[var(--expense)]'}"
								/>

								<button
									type="button"
									aria-label={`${t('Edit')} ${tx.title}`}
									class="btn btn-ghost btn-sm"
									onclick={() => startEditing(tx)}
								>
									<AppIcon name="edit" class="h-3.5 w-3.5" />
									{t('Edit')}
								</button>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<div id="budgets" class="min-w-0 scroll-mt-24 space-y-6 lg:col-start-2 lg:row-start-1">
			<BudgetLimits budgets={data.budgets} {categories} />
			<SavingsGoals goals={data.goals} />
		</div>

		<div class="min-w-0 lg:col-span-2 lg:row-start-2">
			<BudgetCharts
				expenseByCategory={data.expenseByCategory}
				totalIncome={data.summary.totalIncome}
				totalExpense={data.summary.totalExpense}
			/>
		</div>
	</div>

	<!-- Edit Transaction Panel -->
	{#if editingTransactionId}
		<div class="fixed inset-0 z-50 flex justify-end">
			<button
				type="button"
				class="absolute inset-0 cursor-default bg-[rgb(9_11_18_/_0.58)]"
				aria-label={t('Close')}
				onclick={closeEditPanel}
			></button>

			<div
				bind:this={panelElement}
				tabindex="-1"
				class="relative z-10 flex h-dvh w-full max-w-[34rem] flex-col border-s border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-float)]"
				role="dialog"
				aria-modal="true"
				aria-labelledby="edit-transaction-title"
			>
				<div
					class="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--line)] px-5 py-4"
				>
					<h2 id="edit-transaction-title" class="section-title text-xl">
						{t('Edit Transaction')}
					</h2>

					<button type="button" class="btn-icon" aria-label={t('Close')} onclick={closeEditPanel}>
						<AppIcon name="x" class="h-5 w-5" />
					</button>
				</div>

				<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
					{#if editingError}
						<div role="alert" class="notice notice-error mb-4">
							<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
							<p>{t(editingError)}</p>
						</div>
					{/if}

					<form
						id="edit-transaction-form"
						method="POST"
						action="?/updateTransaction"
						enctype="multipart/form-data"
						{@attach enhance(() => {
							editingSubmitting = true;
							editingError = '';
							return async ({ result, update }) => {
								editingSubmitting = false;
								if (result.type === 'success') {
									const response = result.data as { receiptStatus?: ReceiptStatus } | undefined;
									let message = t('Changes saved.');
									if (response?.receiptStatus === 'removed') {
										message = t('Receipt removed.');
									} else if (response?.receiptStatus === 'attached') {
										message = editingReceipt ? t('Receipt updated.') : t('Receipt attached.');
									}
									closeEditPanel();
									showToast(message);
								} else if (result.type === 'failure') {
									const failure = result.data as { error?: string } | undefined;
									editingError = failure?.error ?? 'Something went wrong. Please try again.';
								}
								await update();
							};
						})}
						class="space-y-4"
					>
						<input type="hidden" name="id" value={editingTransactionId} />

						<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
							<label class="block sm:col-span-2">
								<span class="field-label">{t('Title')}</span>
								<input
									type="text"
									name="title"
									bind:value={editingTitle}
									required
									maxlength="120"
									class="field"
									data-autofocus
								/>
							</label>

							<label class="block">
								<span class="field-label">{t('Amount')}</span>
								<input
									type="number"
									name="amount"
									bind:value={editingAmount}
									min="0.01"
									step="0.01"
									max="1000000000"
									required
									inputmode="decimal"
									class="field num"
								/>
							</label>

							<label class="block">
								<span class="field-label">{t('Type')}</span>
								<select name="type" bind:value={editingType} class="field">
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

							<label class="block">
								<span class="field-label">{t('Date')}</span>
								<input type="date" name="date" bind:value={editingDate} required class="field" />
							</label>
						</div>

						<ReceiptField
							existingReceipt={editingReceipt}
							transactionId={editingTransactionId}
							bind:processing={editingReceiptProcessing}
						/>
					</form>

					<div class="mt-6 border-t border-[var(--line)] pt-4">
						{#if !confirmingDelete}
							<button
								type="button"
								class="btn btn-danger btn-sm"
								onclick={() => (confirmingDelete = true)}
							>
								<AppIcon name="trash" class="h-3.5 w-3.5" />
								{t('Delete transaction')}
							</button>
						{:else}
							<div
								class="rounded-xl border border-[color-mix(in_srgb,var(--expense)_28%,transparent)] bg-[var(--expense-soft)] p-3.5"
							>
								<p class="text-sm leading-relaxed text-[var(--expense)]">
									{t('This permanently deletes the transaction and any attached receipt.')}
								</p>
								<div class="mt-3 flex flex-wrap gap-2">
									<button
										type="button"
										class="btn btn-secondary btn-sm"
										onclick={() => (confirmingDelete = false)}
									>
										{t('Keep transaction')}
									</button>
									<form
										method="POST"
										action="?/deleteTransaction"
										{@attach enhance(() => {
											editingDeleting = true;
											editingError = '';
											return async ({ result, update }) => {
												editingDeleting = false;
												if (result.type === 'success') {
													closeEditPanel();
												} else if (result.type === 'failure') {
													const failure = result.data as { error?: string } | undefined;
													editingError =
														failure?.error ?? 'Something went wrong. Please try again.';
												}
												await update();
											};
										})}
									>
										<input type="hidden" name="id" value={editingTransactionId} />
										<button
											type="submit"
											class="btn btn-solid-danger btn-sm"
											disabled={editingDeleting}
										>
											{editingDeleting ? t('Deleting…') : t('Delete transaction')}
										</button>
									</form>
								</div>
							</div>
						{/if}
					</div>
				</div>

				<div class="sheet-foot">
					<button type="button" class="btn btn-secondary" onclick={closeEditPanel}>
						{t('Cancel')}
					</button>
					<button
						type="submit"
						form="edit-transaction-form"
						disabled={editingSubmitting || editingReceiptProcessing || editingDeleting}
						class="btn btn-primary"
					>
						{editingReceiptProcessing
							? t('Preparing image…')
							: editingSubmitting
								? t('Saving...')
								: t('Update Transaction')}
					</button>
				</div>
			</div>
		</div>
	{/if}

	{#if toastMessage}
		<div class="action-toast" role="status" aria-live="polite">
			<span class="receipt-status-icon shrink-0" aria-hidden="true">
				<AppIcon name="check" class="h-3.5 w-3.5" />
			</span>
			<p>{toastMessage}</p>
		</div>
	{/if}
</div>
