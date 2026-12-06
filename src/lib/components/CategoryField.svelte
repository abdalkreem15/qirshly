<script lang="ts">
	import { getLocalization } from '#lib/i18n.js';

	interface Props {
		categories: string[];
		category?: string;
		creatingCategory?: boolean;
		newCategory?: string;
	}

	let {
		categories,
		category = $bindable('General'),
		creatingCategory = $bindable(false),
		newCategory = $bindable('')
	}: Props = $props();
	const { t } = getLocalization();

	function handleSelectionChange(selected: string) {
		creatingCategory = selected === '__new_category__';
		newCategory = '';
		if (!creatingCategory) category = selected;
	}
</script>

<div class="space-y-2">
	<label class="block text-sm text-slate-300">
		{t('Category')}
		<select
			value={creatingCategory ? '__new_category__' : category}
			onchange={(event) => handleSelectionChange(event.currentTarget.value)}
			class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
		>
			{#each categories as option (option)}
				<option value={option}>{t(option)}</option>
			{/each}
			<option value="__new_category__">{t('Add new category')}</option>
		</select>
	</label>
	{#if creatingCategory}
		<label class="block text-sm text-slate-300">
			{t('Category name')}
			<input
				type="text"
				name="newCategory"
				bind:value={newCategory}
				required
				maxlength="50"
				placeholder={t('Category name')}
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</label>
	{:else}
		<input type="hidden" name="category" value={category} />
	{/if}
</div>
