<script lang="ts">
	import { enhance } from '$app/forms';
	import CategoryField from '#lib/components/CategoryField.svelte';
	import ReceiptField from '#lib/components/ReceiptField.svelte';
	import { getDateStringInTimeZone } from '#lib/date.js';
	import { getLocalization } from '#lib/i18n.js';

	let {
		categories,
		defaultType,
		timezone = 'Africa/Cairo',
		defaultDate
	}: {
		categories: string[];
		defaultType?: 'expense' | 'income' | null;
		timezone?: string;
		defaultDate?: string;
	} = $props();
	const { t } = getLocalization();
	const getDefaultDate = () => defaultDate ?? getDateStringInTimeZone(timezone);

	let title = $state('');
	let amount = $state('');
	let type = $derived(defaultType ?? 'expense');
	let category = $state('General');
	let creatingCategory = $state(false);
	let newCategory = $state('');
	let date = $state(getDefaultDate());
	let submitting = $state(false);
	let preparingReceipt = $state(false);
	let receiptKey = $state(0);
</script>

<form
	method="POST"
	action="?/addTransaction"
	enctype="multipart/form-data"
	use:enhance={() => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				title = '';
				amount = '';
				category = 'General';
				creatingCategory = false;
				newCategory = '';
				date = getDefaultDate();
				preparingReceipt = false;
				receiptKey += 1;
			}
			await update();
		};
	}}
	class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-4 sm:p-5"
>
	<h2 class="text-lg font-semibold text-slate-100">{t('Add Transaction')}</h2>

	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
		<label class="block text-sm text-slate-300">
			{t('Title')}
			<input
				type="text"
				name="title"
				bind:value={title}
				required
				maxlength="120"
				placeholder={t('e.g. Groceries or Freelance')}
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</label>

		<label class="block text-sm text-slate-300">
			{t('Amount')}
			<input
				type="number"
				name="amount"
				bind:value={amount}
				step="0.01"
				min="0.01"
				max="1000000000"
				required
				placeholder="0.00"
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</label>

		<label class="block text-sm text-slate-300">
			{t('Type')}
			<select
				name="type"
				bind:value={type}
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			>
				<option value="expense">{t('Expense')}</option>
				<option value="income">{t('Income')}</option>
			</select>
		</label>

		<CategoryField {categories} bind:category bind:creatingCategory bind:newCategory />
	</div>

	<label class="block text-sm text-slate-300">
		{t('Date')}
		<input
			type="date"
			name="date"
			bind:value={date}
			required
			class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
		/>
	</label>

	{#key receiptKey}
		<ReceiptField bind:processing={preparingReceipt} />
	{/key}

	<button
		type="submit"
		disabled={submitting || preparingReceipt}
		class="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
	>
		{preparingReceipt ? t('Preparing image…') : submitting ? t('Saving...') : t('Save Transaction')}
	</button>
</form>
