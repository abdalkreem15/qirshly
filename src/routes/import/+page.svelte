<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { getLocalization } from '#lib/i18n.js';

	interface ImportResult {
		dryRun: boolean;
		totalRows: number;
		imported: number;
		wouldImport: number;
		duplicates: number;
		invalid: number;
		duplicateRows: {
			sourceRow: number;
			date: string;
			title: string;
			amount: number;
			type: 'income' | 'expense';
		}[];
		invalidRows: { sourceRow: number; reason: string }[];
	}

	let { form }: { form: { error?: string; result?: ImportResult } | null } = $props();

	const localization = getLocalization();
	const { t, formatCurrency } = localization;
	let locale = $derived(localization.locale);

	let dateFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			dateStyle: 'medium',
			timeZone: 'UTC'
		})
	);

	const reasonLabels: Record<string, string> = {
		missing_title: 'Missing title',
		invalid_title: 'Title is too long',
		invalid_category: 'Category is too long',
		missing_date: 'Missing date',
		invalid_date: 'Invalid date',
		invalid_amount: 'Invalid amount',
		invalid_type: 'Invalid type'
	};

	const formatDate = (date: string) => dateFormatter.format(new Date(`${date}T00:00:00Z`));
</script>

<div class="mx-auto max-w-3xl space-y-6">
	<header class="space-y-2">
		<a
			href={resolve('/reports')}
			class="inline-flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
		>
			<span aria-hidden="true">{locale === 'ar' ? '→' : '←'}</span>
			{t('Back to reports')}
		</a>
		<div>
			<p
				class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-indigo-300 uppercase"
			>
				<span class="h-px w-5 bg-indigo-400"></span>
				{t('CSV import')}
			</p>
			<h1 class="text-3xl font-bold tracking-tight text-white sm:text-4xl">
				{t('Import transactions')}
			</h1>
			<p class="mt-2 max-w-2xl text-sm text-slate-400">
				{t(
					'Upload a CSV file exported from qirshly or from your bank. Rows that already exist are skipped so you can import the same file twice safely.'
				)}
			</p>
		</div>
	</header>

	{#if form?.error}
		<div
			role="alert"
			class="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
		>
			{t(form.error)}
		</div>
	{/if}

	<section class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6">
		<form
			method="POST"
			action="?/importCsv"
			enctype="multipart/form-data"
			class="space-y-5"
			use:enhance
		>
			<label class="block space-y-1.5 text-sm font-medium text-slate-300">
				<span>{t('CSV file')}</span>
				<input
					type="file"
					name="file"
					accept=".csv,text/csv,text/plain"
					required
					class="block w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-2.5 text-sm text-slate-300 file:me-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-indigo-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-indigo-500 focus:border-indigo-500 focus:outline-none"
				/>
				<span class="block text-xs font-normal text-slate-500">
					{t(
						'Columns: date, title, amount, and optional type and category. English and Arabic headers are supported.'
					)}
				</span>
			</label>

			<label class="block space-y-1.5 text-sm font-medium text-slate-300 sm:max-w-xs">
				<span>{t('Date format')}</span>
				<select
					name="dateFormat"
					class="block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
				>
					<option value="auto">{t('Auto-detect (YYYY-MM-DD)')}</option>
					<option value="dmy">{t('Day/Month/Year')}</option>
					<option value="mdy">{t('Month/Day/Year')}</option>
					<option value="ymd">{t('Year/Month/Day')}</option>
				</select>
			</label>

			<div class="space-y-3 border-t border-slate-800 pt-4">
				<label class="flex cursor-pointer items-start gap-3 text-sm text-slate-300">
					<input
						type="checkbox"
						name="dryRun"
						class="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-600 bg-slate-900 accent-indigo-500"
					/>
					<span>
						<span class="font-medium text-slate-200">{t('Preview only (dry run)')}</span>
						<span class="block text-xs text-slate-500">
							{t('Check the duplicate and invalid counts without saving anything.')}
						</span>
					</span>
				</label>

				<label class="flex cursor-pointer items-start gap-3 text-sm text-slate-300">
					<input
						type="checkbox"
						name="importDuplicates"
						class="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-600 bg-slate-900 accent-indigo-500"
					/>
					<span>
						<span class="font-medium text-slate-200">{t('Import duplicates too')}</span>
						<span class="block text-xs text-slate-500">
							{t('Also import rows that match an existing transaction.')}
						</span>
					</span>
				</label>
			</div>

			<button
				type="submit"
				class="w-full cursor-pointer rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 sm:w-auto"
			>
				{t('Import CSV')}
			</button>
		</form>
	</section>

	{#if form?.result}
		{@const result = form.result}
		<section
			aria-live="polite"
			class="space-y-4 rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6"
		>
			<div>
				<h2 class="text-lg font-semibold text-slate-100">
					{result.dryRun ? t('Preview complete') : t('Import complete')}
				</h2>
				<p class="mt-1 text-sm text-slate-400">
					{result.dryRun
						? t('Nothing was saved. Run the import again without preview mode to save these rows.')
						: t('Your new transactions are now available on the dashboard and reports.')}
				</p>
			</div>

			<dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
					<dt class="text-xs text-slate-400">{t('Rows read')}</dt>
					<dd class="mt-1 text-xl font-semibold text-slate-100 tabular-nums">
						{result.totalRows}
					</dd>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
					<dt class="text-xs text-slate-400">
						{result.dryRun ? t('Would import') : t('Imported')}
					</dt>
					<dd class="mt-1 text-xl font-semibold text-emerald-400 tabular-nums">
						{result.dryRun ? result.wouldImport : result.imported}
					</dd>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
					<dt class="text-xs text-slate-400">{t('Duplicates skipped')}</dt>
					<dd class="mt-1 text-xl font-semibold text-amber-300 tabular-nums">
						{result.duplicates}
					</dd>
				</div>
				<div class="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
					<dt class="text-xs text-slate-400">{t('Invalid rows')}</dt>
					<dd class="mt-1 text-xl font-semibold text-rose-400 tabular-nums">
						{result.invalid}
					</dd>
				</div>
			</dl>

			{#if !result.dryRun && result.imported > 0}
				<a
					href={resolve('/reports')}
					class="inline-flex rounded-lg border border-slate-700 bg-slate-900/70 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-indigo-500/50 hover:text-white"
				>
					{t('View reports')}
				</a>
			{/if}

			{#if result.duplicateRows.length > 0}
				<div class="space-y-2 border-t border-slate-800 pt-4">
					<h3 class="text-sm font-semibold text-slate-200">{t('Duplicate rows')}</h3>
					<div class="overflow-x-auto rounded-lg border border-slate-800">
						<table class="w-full min-w-125 text-start text-sm">
							<thead class="bg-slate-950/60 text-xs text-slate-400">
								<tr>
									<th class="px-3 py-2 font-medium">{t('Row')}</th>
									<th class="px-3 py-2 font-medium">{t('Date')}</th>
									<th class="px-3 py-2 font-medium">{t('Title')}</th>
									<th class="px-3 py-2 text-end font-medium">{t('Amount')}</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-slate-800">
								{#each result.duplicateRows as row (row.sourceRow)}
									<tr>
										<td class="px-3 py-2 text-slate-500 tabular-nums">{row.sourceRow}</td>
										<td class="px-3 py-2 whitespace-nowrap text-slate-400">
											{formatDate(row.date)}
										</td>
										<td class="max-w-64 truncate px-3 py-2 text-slate-200">{row.title}</td>
										<td class="px-3 py-2 text-end whitespace-nowrap text-slate-300 tabular-nums">
											{row.type === 'income' ? '+' : '-'}{formatCurrency(row.amount)}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					{#if result.duplicates > result.duplicateRows.length}
						<p class="text-xs text-slate-500">{t('Showing the first 20 rows.')}</p>
					{/if}
				</div>
			{/if}

			{#if result.invalidRows.length > 0}
				<div class="space-y-2 border-t border-slate-800 pt-4">
					<h3 class="text-sm font-semibold text-slate-200">{t('Invalid rows')}</h3>
					<div class="overflow-x-auto rounded-lg border border-slate-800">
						<table class="w-full min-w-75 text-start text-sm">
							<thead class="bg-slate-950/60 text-xs text-slate-400">
								<tr>
									<th class="px-3 py-2 font-medium">{t('Row')}</th>
									<th class="px-3 py-2 font-medium">{t('Reason')}</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-slate-800">
								{#each result.invalidRows as row (row.sourceRow)}
									<tr>
										<td class="px-3 py-2 text-slate-500 tabular-nums">{row.sourceRow}</td>
										<td class="px-3 py-2 text-slate-300">
											{t(reasonLabels[row.reason] ?? 'Invalid row')}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					{#if result.invalid > result.invalidRows.length}
						<p class="text-xs text-slate-500">{t('Showing the first 20 rows.')}</p>
					{/if}
				</div>
			{/if}
		</section>
	{/if}
</div>
