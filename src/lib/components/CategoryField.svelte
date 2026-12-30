<script lang="ts">
	import { getLocalization } from '#lib/i18n.js';

	interface Props {
		categories: string[];
		category?: string;
		creatingCategory?: boolean;
		newCategory?: string;
	}

	const uid = $props.id();

	let {
		categories,
		category = $bindable('General'),
		creatingCategory = $bindable(false),
		newCategory = $bindable('')
	}: Props = $props();
	const { t } = getLocalization();
	const selectId = `${uid}-category`;

	function handleSelectionChange(selected: string) {
		creatingCategory = selected === '__new_category__';
		newCategory = '';
		if (!creatingCategory) category = selected;
	}
</script>

<div>
	<label class="field-label" for={selectId}>
		{t('Category')}
	</label>
	<select
		id={selectId}
		value={creatingCategory ? '__new_category__' : category}
		onchange={(event) => handleSelectionChange(event.currentTarget.value)}
		class="field"
	>
		{#each categories as option (option)}
			<option value={option}>{t(option)}</option>
		{/each}
		<option value="__new_category__">{t('Add new category')}</option>
	</select>

	{#if creatingCategory}
		<label class="field-label mt-2.5">
			{t('Category name')}
			<input
				type="text"
				name="newCategory"
				bind:value={newCategory}
				required
				maxlength="50"
				placeholder={t('Category name')}
				class="field mt-1.5"
			/>
		</label>
	{:else}
		<input type="hidden" name="category" value={category} />
	{/if}
</div>
