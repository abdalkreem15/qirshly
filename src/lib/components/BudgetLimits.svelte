<script lang="ts">
	import { enhance } from '$app/forms';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import { getLocalization } from '#lib/i18n.js';
	import AppIcon from './AppIcon.svelte';
	import Money from './Money.svelte';

	interface BudgetWithSpending {
		id: string;
		category: string;
		monthlyLimit: number;
		spent: number;
	}

	let { budgets, categories }: { budgets: BudgetWithSpending[]; categories: string[] } = $props();
	const { t } = getLocalization();
	let category = $state('General');
	let creatingCategory = $state(false);
	let newCategory = $state('');
	let monthlyLimit = $state('');
	let formOpen = $state(false);
	let confirmingRemovalId = $state<string | null>(null);

	let budgetRows = $derived(
		budgets.map((budget) => {
			const percentage = budget.monthlyLimit > 0 ? (budget.spent / budget.monthlyLimit) * 100 : 0;
			const progress = Math.min(100, Math.round(percentage));
			const exceeded = budget.spent > budget.monthlyLimit;
			const reached = budget.spent >= budget.monthlyLimit;
			const nearLimit = !reached && percentage >= 80;

			return {
				...budget,
				progress,
				exceeded,
				reached,
				nearLimit,
				overAmount: Math.max(0, budget.spent - budget.monthlyLimit),
				statusKey: exceeded
					? 'Over budget by'
					: reached
						? 'Budget limit reached'
						: nearLimit
							? 'Approaching budget limit'
							: 'On track',
				statusTone: reached
					? 'text-[var(--expense)]'
					: nearLimit
						? 'text-[var(--warning)]'
						: 'text-[var(--income)]',
				barTone: reached ? 'is-expense' : nearLimit ? 'is-warning' : ''
			};
		})
	);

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
				formOpen = false;
			}
			await update();
		};
	}
</script>

<section class="panel space-y-4">
	<div class="flex items-start justify-between gap-3">
		<div class="flex min-w-0 items-start gap-2.5">
			<span
				class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
			>
				<AppIcon name="target" class="h-4 w-4" />
			</span>
			<div class="min-w-0">
				<h2 class="section-title text-xl">{t('Monthly Budgets')}</h2>
				<p class="mt-1 text-xs leading-relaxed text-[var(--muted)]">
					{t('Set a monthly spending limit for each category.')}
				</p>
			</div>
		</div>

		<span class="count-badge shrink-0">{budgets.length}</span>
	</div>

	<details
		bind:open={formOpen}
		class="group rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)]"
	>
		<summary
			class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-2)] transition hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] [&::-webkit-details-marker]:hidden"
		>
			<span class="flex items-center gap-2">
				<AppIcon name="plus" class="h-4 w-4" />
				{t('Set a budget')}
			</span>
			<AppIcon name="chevron-down" class="h-4 w-4 transition-transform group-open:rotate-180" />
		</summary>

		<form
			method="POST"
			action="?/saveBudget"
			{@attach enhance(() => clearFormOnSuccess())}
			class="space-y-3 border-t border-[var(--line)] p-3.5"
		>
			<CategoryField {categories} bind:category bind:creatingCategory bind:newCategory />
			<label class="block">
				<span class="field-label">{t('Monthly limit')}</span>
				<input
					type="number"
					name="monthlyLimit"
					bind:value={monthlyLimit}
					step="0.01"
					min="0.01"
					max="1000000000"
					required
					placeholder="0.00"
					inputmode="decimal"
					class="field num"
				/>
			</label>
			<button type="submit" class="btn btn-primary w-full">
				{t('Save budget')}
			</button>
		</form>
	</details>

	{#if budgetRows.length === 0}
		<div
			class="rounded-xl border border-dashed border-[var(--line)] bg-[var(--inset)] px-4 py-6 text-center"
		>
			<span
				class="mx-auto mb-2.5 grid h-9 w-9 place-items-center rounded-full bg-[var(--surface)] text-[var(--muted)]"
			>
				<AppIcon name="target" class="h-4 w-4" />
			</span>
			<p class="text-sm leading-relaxed text-[var(--muted)]">
				{t('No budgets yet. Add a category limit to track spending.')}
			</p>
		</div>
	{:else}
		<div class="space-y-3">
			{#each budgetRows as budget (budget.id)}
				<article class="rounded-xl border border-[var(--line)] bg-[var(--raised)] p-3.5">
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<p class="text-sm font-semibold break-words text-[var(--ink)]">
								{t(budget.category)}
							</p>
							<p class="mt-1 text-xs tabular-nums">
								<Money
									amount={budget.spent}
									class={budget.reached
										? 'font-semibold text-[var(--expense)]'
										: 'font-medium text-[var(--ink)]'}
								/>
								<span class="text-[var(--muted)]">
									/ <Money amount={budget.monthlyLimit} />
								</span>
							</p>
						</div>

						{#if confirmingRemovalId !== budget.id}
							<button
								type="button"
								aria-label="{t('Remove budget for')} {t(budget.category)}"
								class="btn btn-ghost btn-sm shrink-0 text-[var(--muted)]"
								onclick={() => (confirmingRemovalId = budget.id)}
							>
								{t('Remove')}
							</button>
						{/if}
					</div>

					{#if confirmingRemovalId === budget.id}
						<div
							class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[color-mix(in_srgb,var(--expense)_25%,transparent)] bg-[var(--expense-soft)] px-3 py-2"
						>
							<span class="text-xs font-medium text-[var(--expense)]">
								{t('Remove this budget?')}
							</span>
							<div class="flex items-center gap-1.5">
								<button
									type="button"
									class="btn btn-secondary btn-sm"
									onclick={() => (confirmingRemovalId = null)}
								>
									{t('Keep')}
								</button>
								<form method="POST" action="?/deleteBudget" {@attach enhance()}>
									<input type="hidden" name="id" value={budget.id} />
									<button type="submit" class="btn btn-solid-danger btn-sm">
										{t('Remove')}
									</button>
								</form>
							</div>
						</div>
					{/if}

					<div class="mt-3 flex items-start justify-between gap-2 text-[11px]">
						<span class="flex min-w-0 items-start gap-1.5 font-medium {budget.statusTone}">
							<span class="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-current"></span>
							<span class="break-words">
								{t(budget.statusKey)}
								{#if budget.exceeded}
									<Money amount={budget.overAmount} class="font-semibold" />
								{/if}
							</span>
						</span>
						<span class="shrink-0 text-[var(--muted)] tabular-nums">{budget.progress}%</span>
					</div>

					<div
						class="progress-track mt-2"
						role="progressbar"
						aria-label="{t('Budget progress for')} {t(budget.category)}"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={budget.progress}
						aria-valuetext="{t(budget.statusKey)} {budget.progress}%"
					>
						<div class="progress-fill {budget.barTone}" style="width: {budget.progress}%"></div>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</section>
