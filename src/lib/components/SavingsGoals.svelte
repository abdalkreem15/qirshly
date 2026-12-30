<script lang="ts">
	import { enhance } from '$app/forms';
	import { getLocalization } from '#lib/i18n.js';
	import type { SavingsGoal } from '#lib/server/db/schema.js';
	import AppIcon from './AppIcon.svelte';
	import Money from './Money.svelte';

	const { t } = getLocalization();

	interface Props {
		goals: SavingsGoal[];
	}

	let { goals }: Props = $props();

	let name = $state('');
	let targetAmount = $state('');
	let savedAmount = $state('0');
	let topUpAmounts = $state<Record<string, string>>({});
	let withdrawAmounts = $state<Record<string, string>>({});
	let formOpen = $state(false);
	let confirmingWithdrawId = $state<string | null>(null);
	let confirmingRemoveId = $state<string | null>(null);

	let goalRows = $derived(
		goals.map((goal) => {
			const pct = Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100));
			const reached = goal.savedAmount >= goal.targetAmount;
			return {
				...goal,
				pct,
				reached,
				hasSaved: goal.savedAmount > 0,
				remaining: Math.max(0, goal.targetAmount - goal.savedAmount)
			};
		})
	);
</script>

<section class="panel space-y-4">
	<div class="flex items-start justify-between gap-3">
		<div class="flex min-w-0 items-start gap-2.5">
			<span
				class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--income-soft)] text-[var(--income)]"
			>
				<AppIcon name="gift" class="h-4 w-4" />
			</span>
			<h2 class="section-title text-xl">{t('Savings Goals')}</h2>
		</div>
		<span class="count-badge shrink-0">{goals.length}</span>
	</div>

	<details
		bind:open={formOpen}
		class="group rounded-xl border border-dashed border-[var(--line-strong)] bg-[var(--surface)]"
	>
		<summary
			class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[var(--ink-2)] transition hover:bg-[var(--income-soft)] hover:text-[var(--income)] [&::-webkit-details-marker]:hidden"
		>
			<span class="flex items-center gap-2">
				<AppIcon name="plus" class="h-4 w-4" />
				{t('Add Goal')}
			</span>
			<AppIcon name="chevron-down" class="h-4 w-4 transition-transform group-open:rotate-180" />
		</summary>

		<form
			method="POST"
			action="?/addGoal"
			{@attach enhance(() => {
				return async ({ result, update }) => {
					if (result.type === 'success') {
						name = '';
						targetAmount = '';
						savedAmount = '0';
						formOpen = false;
					}
					await update();
				};
			})}
			class="space-y-3 border-t border-[var(--line)] p-3.5"
		>
			<label class="block">
				<span class="field-label">{t('Goal name')}</span>
				<input
					type="text"
					name="name"
					bind:value={name}
					required
					maxlength="100"
					placeholder={t('Goal name')}
					class="field"
				/>
			</label>
			<div class="grid grid-cols-2 gap-2.5">
				<label class="block">
					<span class="field-label">{t('Target')}</span>
					<input
						type="number"
						name="targetAmount"
						bind:value={targetAmount}
						step="0.01"
						min="0.01"
						max="1000000000"
						required
						placeholder="0.00"
						inputmode="decimal"
						class="field num"
					/>
				</label>
				<label class="block">
					<span class="field-label">{t('Initial saved')}</span>
					<input
						type="number"
						name="savedAmount"
						bind:value={savedAmount}
						step="0.01"
						min="0"
						max={targetAmount}
						placeholder="0.00"
						inputmode="decimal"
						class="field num"
					/>
				</label>
			</div>
			<button type="submit" class="btn btn-primary w-full">
				{t('Add Goal')}
			</button>
		</form>
	</details>

	{#if goalRows.length === 0}
		<p
			class="rounded-xl border border-dashed border-[var(--line)] bg-[var(--inset)] px-4 py-5 text-sm leading-relaxed text-[var(--muted)]"
		>
			{t('No savings goals yet. Create one above to track progress.')}
		</p>
	{:else}
		<div class="space-y-3">
			{#each goalRows as goal (goal.id)}
				<article class="rounded-xl border border-[var(--line)] bg-[var(--raised)] p-4">
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<p class="text-sm font-semibold break-words text-[var(--ink)]">{goal.name}</p>
							<p class="mt-1 text-xs leading-relaxed text-[var(--muted)]">
								<Money amount={goal.savedAmount} class="font-medium text-[var(--ink-2)]" />
								/ <Money amount={goal.targetAmount} />
								<span class="tabular-nums">({goal.pct}%)</span>
							</p>
						</div>

						{#if goal.reached}
							<span class="badge badge-income shrink-0">
								<AppIcon name="check" class="h-3 w-3" />
								{t('Goal reached')}
							</span>
						{/if}
					</div>

					<div
						class="progress-track mt-3"
						role="progressbar"
						aria-label={goal.name}
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={goal.pct}
						aria-valuetext="{goal.pct}%"
					>
						<div
							class="progress-fill {goal.reached ? 'is-income' : ''}"
							style="width: {goal.pct}%"
						></div>
					</div>

					<div class="mt-3 space-y-2">
						{#if !goal.reached}
							<form
								method="POST"
								action="?/contributeGoal"
								{@attach enhance(() => {
									return async ({ result, update }) => {
										if (result.type === 'success') {
											topUpAmounts[goal.id] = '';
										}
										await update();
									};
								})}
								class="flex gap-2"
							>
								<input type="hidden" name="id" value={goal.id} />
								<label class="min-w-0 flex-1">
									<span class="sr-only">{t('+ Add amount')}</span>
									<input
										type="number"
										name="addAmount"
										bind:value={topUpAmounts[goal.id]}
										step="0.01"
										min="0.01"
										max={goal.remaining}
										required
										placeholder={t('+ Add amount')}
										inputmode="decimal"
										class="field num"
									/>
								</label>
								<button type="submit" class="btn btn-secondary shrink-0">
									{t('Contribute')}
								</button>
							</form>
						{/if}

						{#if goal.hasSaved}
							<form
								method="POST"
								action="?/withdrawGoal"
								{@attach enhance(({ cancel }) => {
									if (confirmingWithdrawId !== goal.id) {
										cancel();
										confirmingWithdrawId = goal.id;
										return;
									}

									return async ({ result, update }) => {
										if (result.type === 'success') {
											withdrawAmounts[goal.id] = '';
											confirmingWithdrawId = null;
										}
										await update();
									};
								})}
								class="space-y-2"
							>
								<input type="hidden" name="id" value={goal.id} />
								<div class="flex gap-2">
									<label class="min-w-0 flex-1">
										<span class="sr-only">{t('Withdrawal amount')}</span>
										<input
											type="number"
											name="withdrawAmount"
											bind:value={withdrawAmounts[goal.id]}
											step="0.01"
											min="0.01"
											max={goal.savedAmount}
											required
											placeholder={t('Withdrawal amount')}
											inputmode="decimal"
											class="field num"
										/>
									</label>
									{#if confirmingWithdrawId !== goal.id}
										<button type="submit" class="btn btn-secondary shrink-0">
											{t('Withdraw')}
										</button>
									{/if}
								</div>

								{#if confirmingWithdrawId === goal.id}
									<div
										class="rounded-lg border border-[color-mix(in_srgb,var(--warning)_28%,transparent)] bg-[var(--warning-soft)] p-3"
									>
										<p class="text-xs leading-relaxed text-[var(--warning)]">
											{t('Are you sure you want to withdraw from this savings goal?')}
										</p>
										<div class="mt-2 flex flex-wrap gap-2">
											<button
												type="button"
												class="btn btn-secondary btn-sm"
												onclick={() => (confirmingWithdrawId = null)}
											>
												{t('Keep')}
											</button>
											<button type="submit" class="btn btn-danger btn-sm">
												{t('Withdraw')}
											</button>
										</div>
									</div>
								{/if}
							</form>
						{/if}

						{#if goal.reached}
							{#if confirmingRemoveId === goal.id}
								<div
									class="rounded-lg border border-[color-mix(in_srgb,var(--expense)_28%,transparent)] bg-[var(--expense-soft)] p-3"
								>
									<p class="text-xs leading-relaxed text-[var(--expense)]">
										{t('Are you sure you want to remove this savings goal?')}
									</p>
									<div class="mt-2 flex flex-wrap items-center gap-2">
										<button
											type="button"
											class="btn btn-secondary btn-sm"
											onclick={() => (confirmingRemoveId = null)}
										>
											{t('Keep')}
										</button>
										<form
											method="POST"
											action="?/deleteGoal"
											{@attach enhance(() => {
												return async ({ result, update }) => {
													if (result.type === 'success') confirmingRemoveId = null;
													await update();
												};
											})}
										>
											<input type="hidden" name="id" value={goal.id} />
											<button type="submit" class="btn btn-solid-danger btn-sm">
												{t('Remove goal')}
											</button>
										</form>
									</div>
								</div>
							{:else}
								<button
									type="button"
									class="btn btn-danger btn-sm w-full justify-center sm:w-auto"
									onclick={() => (confirmingRemoveId = goal.id)}
								>
									{t('Remove goal')}
								</button>
							{/if}
						{/if}
					</div>
				</article>
			{/each}
		</div>
	{/if}
</section>
