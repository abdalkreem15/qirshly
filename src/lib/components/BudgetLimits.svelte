<script lang="ts">
	import { enhance } from '$app/forms';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import { getLocalization } from '#lib/i18n.js';

	interface BudgetWithSpending {
		id: string;
		category: string;
		monthlyLimit: number;
		spent: number;
	}

	let { budgets, categories }: { budgets: BudgetWithSpending[]; categories: string[] } = $props();
	const { t, formatCurrency } = getLocalization();
	let category = $state('General');
	let creatingCategory = $state(false);
	let newCategory = $state('');
	let monthlyLimit = $state('');

	function clearFormOnSuccess() {
		return async ({
			result,
			update
		}: {
			result: { type: string };
			update: () => Promise<void>;
		}) => {
			if (result.type === 'success') {
				category = 'General';
				creatingCategory = false;
				newCategory = '';
				monthlyLimit = '';
			}
			await update();
		};
	}
</script>

<section id="budgets" class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5">
	<div>
		<h2 class="text-lg font-semibold text-slate-100">{t('Monthly Budgets')}</h2>
		<p class="mt-1 text-xs text-slate-400">
			{t('Set a monthly spending limit for each category.')}
		</p>
	</div>

	<form
		method="POST"
		action="?/saveBudget"
		use:enhance={() => clearFormOnSuccess()}
		class="space-y-2"
	>
		<CategoryField {categories} bind:category bind:creatingCategory bind:newCategory />
		<label class="block text-xs text-slate-300">
			{t('Monthly limit')}
			<input
				type="number"
				name="monthlyLimit"
				bind:value={monthlyLimit}
				step="0.01"
				min="0.01"
				max="1000000000"
				required
				placeholder="0.00"
				class="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
			/>
		</label>
		<button
			type="submit"
			class="w-full cursor-pointer rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500"
		>
			{t('Save budget')}
		</button>
	</form>

	{#if budgets.length === 0}
		<p class="text-sm text-slate-400">
			{t('No budgets yet. Add a category limit to track spending.')}
		</p>
	{:else}
		<div class="space-y-3">
			{#each budgets as budget (budget.id)}
				{@const percentage = (budget.spent / budget.monthlyLimit) * 100}
				{@const progress = Math.min(100, Math.round(percentage))}
				{@const exceeded = budget.spent > budget.monthlyLimit}
				{@const reached = budget.spent >= budget.monthlyLimit}
				<div class="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<p class="truncate text-sm font-medium text-slate-100">{t(budget.category)}</p>
							<p class="mt-1 text-xs text-slate-400">
								{formatCurrency(budget.spent)} / {formatCurrency(budget.monthlyLimit)}
							</p>
						</div>
						<form method="POST" action="?/deleteBudget" use:enhance>
							<input type="hidden" name="id" value={budget.id} />
							<button
								type="submit"
								aria-label="{t('Remove budget for')} {t(budget.category)}"
								class="cursor-pointer rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
							>
								{t('Remove')}
							</button>
						</form>
					</div>
					<div
						class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800"
						role="progressbar"
						aria-label="{t('Budget progress for')} {t(budget.category)}"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={progress}
					>
						<div
							class="h-full rounded-full transition-all {reached ? 'bg-rose-500' : 'bg-indigo-500'}"
							style="width: {progress}%"
						></div>
					</div>
					<p
						class="mt-2 text-xs {reached
							? 'text-rose-300'
							: percentage >= 80
								? 'text-amber-300'
								: 'text-slate-400'}"
					>
						{#if exceeded}
							{t('Over budget by')} {formatCurrency(budget.spent - budget.monthlyLimit)}
						{:else if reached}
							{t('Budget limit reached')}
						{:else if percentage >= 80}
							{t('Approaching budget limit')}
						{:else}
							{t('On track')}
						{/if}
					</p>
				</div>
			{/each}
		</div>
	{/if}
</section>
