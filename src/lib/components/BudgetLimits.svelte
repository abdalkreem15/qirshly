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

<section class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
	<div class="flex items-start justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-lg font-semibold text-slate-100">{t('Monthly Budgets')}</h2>
			<p class="mt-1 text-xs leading-relaxed text-slate-400">
				{t('Set a monthly spending limit for each category.')}
			</p>
		</div>

		<span
			class="shrink-0 rounded-full border border-slate-700/80 bg-slate-950/70 px-2.5 py-1 text-xs font-medium text-slate-400"
		>
			{budgets.length}
		</span>
	</div>

	<form
		method="POST"
		action="?/saveBudget"
		use:enhance={() => clearFormOnSuccess()}
		class="space-y-3 rounded-xl border border-slate-800/80 bg-slate-950/45 p-3.5"
	>
		<CategoryField {categories} bind:category bind:creatingCategory bind:newCategory />
		<label class="block text-xs font-medium text-slate-300">
			<span class="mb-1.5 block">{t('Monthly limit')}</span>
			<input
				type="number"
				name="monthlyLimit"
				bind:value={monthlyLimit}
				step="0.01"
				min="0.01"
				max="1000000000"
				required
				placeholder="0.00"
				class="block w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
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
		<div
			class="rounded-xl border border-dashed border-slate-700/80 bg-slate-950/40 px-4 py-6 text-center"
		>
			<span
				class="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-slate-800/80 text-slate-400"
			>
				◆
			</span>
			<p class="text-sm leading-relaxed text-slate-400">
				{t('No budgets yet. Add a category limit to track spending.')}
			</p>
		</div>
	{:else}
		<div class="space-y-3">
			{#each budgets as budget (budget.id)}
				{@const percentage =
					budget.monthlyLimit > 0 ? (budget.spent / budget.monthlyLimit) * 100 : 0}
				{@const progress = Math.min(100, Math.round(percentage))}
				{@const exceeded = budget.spent > budget.monthlyLimit}
				{@const reached = budget.spent >= budget.monthlyLimit}
				{@const nearLimit = !reached && percentage >= 80}
				{@const statusText = exceeded
					? `${t('Over budget by')} ${formatCurrency(budget.spent - budget.monthlyLimit)}`
					: reached
						? t('Budget limit reached')
						: nearLimit
							? t('Approaching budget limit')
							: t('On track')}
				{@const statusColor = reached
					? 'text-rose-300'
					: nearLimit
						? 'text-amber-300'
						: 'text-emerald-300'}
				{@const dotColor = reached ? 'bg-rose-400' : nearLimit ? 'bg-amber-400' : 'bg-emerald-400'}
				{@const barColor = reached ? 'bg-rose-500' : nearLimit ? 'bg-amber-400' : 'bg-emerald-400'}

				<article class="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<p class="text-sm font-semibold break-words text-slate-100">
								{t(budget.category)}
							</p>
							<p class="mt-1 text-xs text-slate-400 tabular-nums">
								<span class={reached ? 'font-medium text-rose-300' : 'text-slate-200'}>
									{formatCurrency(budget.spent)}
								</span>
								<span class="text-slate-500"> / {formatCurrency(budget.monthlyLimit)}</span>
							</p>
						</div>

						<form method="POST" action="?/deleteBudget" use:enhance>
							<input type="hidden" name="id" value={budget.id} />
							<button
								type="submit"
								aria-label="{t('Remove budget for')} {t(budget.category)}"
								class="min-h-11 shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300 sm:min-h-0"
							>
								{t('Remove')}
							</button>
						</form>
					</div>

					<div class="mt-3 flex items-start justify-between gap-2 text-[11px]">
						<span class="flex min-w-0 items-start gap-1.5 font-medium {statusColor}">
							<span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full {dotColor}"></span>
							<span class="break-words">{statusText}</span>
						</span>
						<span class="shrink-0 text-slate-400 tabular-nums">{progress}%</span>
					</div>

					<div
						class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800"
						role="progressbar"
						aria-label="{t('Budget progress for')} {t(budget.category)}"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={progress}
						aria-valuetext={statusText}
					>
						<div
							class="h-full rounded-full {barColor} transition-all"
							style="width: {progress}%"
						></div>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</section>
