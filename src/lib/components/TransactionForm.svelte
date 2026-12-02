<script lang="ts">
	import { enhance } from '$app/forms';

	const today = new Date().toISOString().split('T')[0];

	let title = $state('');
	let amount = $state('');
	let type = $state<'expense' | 'income'>('expense');
	let category = $state('General');
	let date = $state(today);
	let submitting = $state(false);
</script>

<form
	method="POST"
	action="?/addTransaction"
	use:enhance={() => {
		submitting = true;
		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				title = '';
				amount = '';
				category = 'General';
				date = today;
			}
			await update();
		};
	}}
	class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5"
>
	<h2 class="text-lg font-semibold text-slate-100">Add Transaction</h2>

	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
		<label class="block text-sm text-slate-300">
			Title
			<input
				type="text"
				name="title"
				bind:value={title}
				required
				placeholder="e.g. Groceries or Freelance"
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</label>

		<label class="block text-sm text-slate-300">
			Amount
			<input
				type="number"
				name="amount"
				bind:value={amount}
				step="0.01"
				min="0.01"
				required
				placeholder="0.00"
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</label>

		<label class="block text-sm text-slate-300">
			Type
			<select
				name="type"
				bind:value={type}
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			>
				<option value="expense">Expense</option>
				<option value="income">Income</option>
			</select>
		</label>

		<label class="block text-sm text-slate-300">
			Category
			<input
				type="text"
				name="category"
				bind:value={category}
				placeholder="Food, Bills, Study..."
				class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
			/>
		</label>
	</div>

	<label class="block text-sm text-slate-300">
		Date
		<input
			type="date"
			name="date"
			bind:value={date}
			required
			class="mt-2 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none"
		/>
	</label>

	<button
		type="submit"
		disabled={submitting}
		class="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
	>
		{submitting ? 'Saving...' : 'Save Transaction'}
	</button>
</form>
