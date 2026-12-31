<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import ReceiptField from '#lib/components/ReceiptField.svelte';
	import { getDateStringInTimeZone } from '#lib/date.js';
	import { getLocalization } from '#lib/i18n.js';
	import AppIcon from './AppIcon.svelte';

	let {
		categories,
		defaultType,
		timezone = 'Africa/Cairo',
		defaultDate,
		onCancel
	}: {
		categories: string[];
		defaultType?: 'expense' | 'income' | null;
		timezone?: string;
		defaultDate?: string;
		onCancel?: () => void;
	} = $props();
	const { t } = getLocalization();
	const getDefaultDate = () => defaultDate ?? getDateStringInTimeZone(timezone);

	let title = $state('');
	let amount = $state('');
	let type = $state<'expense' | 'income'>(untrack(() => defaultType ?? 'expense'));
	let category = $state('General');
	let creatingCategory = $state(false);
	let newCategory = $state('');
	let date = $state(getDefaultDate());
	let submitting = $state(false);
	let preparingReceipt = $state(false);
	let receiptKey = $state(0);
	let savedMessage = $state('');

	function clearSavedMessage() {
		savedMessage = '';
	}

	$effect(() => {
		if (defaultType === 'expense' || defaultType === 'income') type = defaultType;
	});

	$effect(() => {
		if (!defaultDate) date = getDateStringInTimeZone(timezone);
	});
</script>

<form
	method="POST"
	action="?/addTransaction"
	enctype="multipart/form-data"
	{@attach enhance(() => {
		submitting = true;
		savedMessage = '';
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				const response = result.data as
					{ receiptStatus?: 'attached' | 'removed' | 'none' } | undefined;
				title = '';
				amount = '';
				category = 'General';
				creatingCategory = false;
				newCategory = '';
				date = getDefaultDate();
				preparingReceipt = false;
				receiptKey += 1;
				savedMessage =
					response?.receiptStatus === 'attached'
						? t('Saved with receipt attached.')
						: t('Transaction saved.');
			}
			await update();
		};
	})}
	oninput={clearSavedMessage}
	onchange={clearSavedMessage}
	class="space-y-4 rounded-[14px] border border-[var(--line-strong)] bg-[var(--surface)] p-4 sm:p-5"
>
	<div class="flex items-start justify-between gap-3">
		<div>
			<p class="kicker">{t('New entry')}</p>
			<h3 class="section-title mt-1 text-xl">{t('Add Transaction')}</h3>
		</div>
		{#if onCancel}
			<button type="button" class="btn-icon" aria-label={t('Close')} onclick={onCancel}>
				<AppIcon name="x" class="h-5 w-5" />
			</button>
		{/if}
	</div>

	<div class="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
		<label class="block sm:col-span-2">
			<span class="field-label">{t('Title')}</span>
			<input
				type="text"
				name="title"
				bind:value={title}
				required
				maxlength="120"
				placeholder={t('e.g. Groceries or Freelance')}
				class="field"
			/>
		</label>

		<label class="block">
			<span class="field-label">{t('Amount')}</span>
			<input
				type="number"
				name="amount"
				bind:value={amount}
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
			<span class="field-label">{t('Type')}</span>
			<select name="type" bind:value={type} class="field">
				<option value="expense">{t('Expense')}</option>
				<option value="income">{t('Income')}</option>
			</select>
		</label>

		<CategoryField {categories} bind:category bind:creatingCategory bind:newCategory />

		<label class="block">
			<span class="field-label">{t('Date')}</span>
			<input type="date" name="date" bind:value={date} required class="field" />
		</label>
	</div>

	{#key receiptKey}
		<ReceiptField bind:processing={preparingReceipt} />
	{/key}

	{#if savedMessage}
		<div class="notice notice-success receipt-saved-notice" role="status" aria-live="polite">
			<span class="receipt-status-icon shrink-0" aria-hidden="true">
				<AppIcon name="check" class="h-3.5 w-3.5" />
			</span>
			<p>{savedMessage}</p>
		</div>
	{/if}

	<div
		class="flex flex-col-reverse gap-2 border-t border-[var(--line)] pt-4 sm:flex-row sm:justify-end"
	>
		{#if onCancel}
			<button type="button" class="btn btn-secondary" onclick={onCancel}>
				{t('Cancel')}
			</button>
		{/if}
		<button
			type="submit"
			disabled={submitting || preparingReceipt}
			class="btn btn-primary w-full sm:w-auto"
		>
			{preparingReceipt
				? t('Preparing image…')
				: submitting
					? t('Saving...')
					: t('Save Transaction')}
		</button>
	</div>
</form>
