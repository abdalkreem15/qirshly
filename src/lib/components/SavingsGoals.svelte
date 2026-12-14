<script lang="ts">
	import { enhance } from '$app/forms';
	import { getLocalization } from '#lib/i18n.js';
	import type { SavingsGoal } from '#lib/server/db/schema.js';

	const { t, formatCurrency } = getLocalization();

	interface Props {
		goals: SavingsGoal[];
	}

	let { goals }: Props = $props();

	let name = $state('');
	let targetAmount = $state('');
	let savedAmount = $state('0');
	let topUpAmounts = $state<Record<string, string>>({});
	let withdrawAmounts = $state<Record<string, string>>({});
</script>

<div class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5">
	<h2 class="text-lg font-semibold text-slate-100">{t('Savings Goals')}</h2>

	<form
		method="POST"
		action="?/addGoal"
		use:enhance={() => {
			return async ({ result, update }) => {
				if (result.type === 'success') {
					name = '';
					targetAmount = '';
					savedAmount = '0';
				}
				await update();
			};
		}}
		class="grid grid-cols-1 gap-2 sm:grid-cols-2"
	>
		<input
			type="text"
			name="name"
			bind:value={name}
			required
			maxlength="100"
			placeholder={t('Goal name')}
			aria-label={t('Goal name')}
			class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
		/>
		<input
			type="number"
			name="targetAmount"
			bind:value={targetAmount}
			step="0.01"
			min="0.01"
			max="1000000000"
			required
			placeholder={t('Target')}
			aria-label={t('Target')}
			class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
		/>
		<input
			type="number"
			name="savedAmount"
			bind:value={savedAmount}
			step="0.01"
			min="0"
			max={targetAmount}
			placeholder={t('Initial saved')}
			aria-label={t('Initial saved')}
			class="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
		/>
		<button
			type="submit"
			class="cursor-pointer rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500"
		>
			{t('Add Goal')}
		</button>
	</form>

	{#if goals.length === 0}
		<p class="text-sm text-slate-400">
			{t('No savings goals yet. Create one above to track progress.')}
		</p>
	{:else}
		<div class="space-y-3">
			{#each goals as goal (goal.id)}
				{@const pct = Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100))}
				{@const reached = goal.savedAmount >= goal.targetAmount}
				{@const hasSaved = goal.savedAmount > 0}
				<div class="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
					<div class="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between">
						<span class="font-medium break-words text-slate-100">{goal.name}</span>
						<span class="text-xs text-slate-400 sm:text-sm">
							{formatCurrency(goal.savedAmount)} / {formatCurrency(goal.targetAmount)} ({pct}%)
						</span>
					</div>

					{#if reached}
						<span
							class="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/20"
						>
							✓ {t('Goal reached')}
						</span>
					{/if}

					<div class="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
						<div
							class="h-full rounded-full {reached
								? 'bg-emerald-500'
								: 'bg-indigo-500'} transition-all"
							style="width: {pct}%"
						></div>
					</div>

					<div class="mt-3 space-y-2">
						{#if !reached}
							<form
								method="POST"
								action="?/contributeGoal"
								use:enhance={() => {
									return async ({ result, update }) => {
										if (result.type === 'success') {
											topUpAmounts[goal.id] = '';
										}
										await update();
									};
								}}
								class="flex flex-col gap-2 sm:flex-row"
							>
								<input type="hidden" name="id" value={goal.id} />
								<input
									type="number"
									name="addAmount"
									bind:value={topUpAmounts[goal.id]}
									step="0.01"
									min="0.01"
									max={goal.targetAmount - goal.savedAmount}
									required
									placeholder={t('+ Add amount')}
									aria-label={t('+ Add amount')}
									class="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none sm:w-36"
								/>
								<button
									type="submit"
									class="min-h-11 w-full cursor-pointer rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 sm:min-h-0 sm:w-auto sm:py-1.5"
								>
									{t('Contribute')}
								</button>
							</form>
						{/if}

						{#if hasSaved}
							<form
								method="POST"
								action="?/withdrawGoal"
								use:enhance={({ cancel }) => {
									if (!confirm(t('Are you sure you want to withdraw from this savings goal?'))) {
										cancel();
										return;
									}

									return async ({ result, update }) => {
										if (result.type === 'success') {
											withdrawAmounts[goal.id] = '';
										}
										await update();
									};
								}}
								class="flex flex-col gap-2 sm:flex-row"
							>
								<input type="hidden" name="id" value={goal.id} />
								<input
									type="number"
									name="withdrawAmount"
									bind:value={withdrawAmounts[goal.id]}
									step="0.01"
									min="0.01"
									max={goal.savedAmount}
									required
									placeholder={t('Withdrawal amount')}
									aria-label={t('Withdrawal amount')}
									class="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none sm:w-36"
								/>
								<button
									type="submit"
									class="min-h-11 w-full cursor-pointer rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20 sm:min-h-0 sm:w-auto sm:py-1.5"
								>
									{t('Withdraw')}
								</button>
							</form>
						{/if}

						{#if reached}
							<form
								method="POST"
								action="?/deleteGoal"
								use:enhance={({ cancel }) => {
									if (!confirm(t('Are you sure you want to remove this savings goal?'))) {
										cancel();
									}
								}}
							>
								<input type="hidden" name="id" value={goal.id} />
								<button
									type="submit"
									class="min-h-11 w-full cursor-pointer rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 sm:min-h-0 sm:w-auto sm:py-1.5"
								>
									{t('Remove goal')}
								</button>
							</form>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}
</div>
