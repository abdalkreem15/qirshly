<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import Money from '#lib/components/Money.svelte';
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
	const { t } = localization;
	let locale = $derived(localization.locale);
	let result = $derived(form?.result ?? null);

	let dateFormatter = $derived(
		new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			dateStyle: 'medium',
			timeZone: 'UTC'
		})
	);

	let numberFormatter = $derived(
		new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
			useGrouping: true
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
	<header class="space-y-3">
		<a
			href={resolve('/reports')}
			class="link inline-flex items-center gap-1.5 text-sm no-underline"
		>
			<AppIcon name={locale === 'ar' ? 'arrow-right' : 'arrow-left'} class="h-3.5 w-3.5" />
			{t('Back to reports')}
		</a>
		<div>
			<p class="kicker flex items-center gap-2">
				<span class="h-px w-5 bg-[var(--accent)]" aria-hidden="true"></span>
				{t('CSV import')}
			</p>
			<h1 class="display-title mt-2">{t('Import transactions')}</h1>
			<p class="lede mt-2">
				{t(
					'Upload a CSV file exported from qirshly or from your bank. Rows that already exist are skipped so you can import the same file twice safely.'
				)}
			</p>
		</div>
	</header>

	{#if form?.error}
		<div role="alert" class="notice notice-error">
			<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
			<p>{t(form.error)}</p>
		</div>
	{/if}

	<section class="panel space-y-5">
		<div class="flex items-start gap-2.5">
			<span
				class="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"
			>
				<AppIcon name="upload" class="h-4 w-4" />
			</span>
			<div>
				<h2 class="section-title text-xl">{t('CSV file')}</h2>
			</div>
		</div>

		<form
			method="POST"
			action="?/importCsv"
			enctype="multipart/form-data"
			class="space-y-5"
			{@attach enhance()}
		>
			<label class="relative block">
				<span class="field-label">{t('CSV file')}</span>
				<div
					class="field-file flex cursor-pointer items-center justify-center gap-2"
					aria-hidden="true"
				>
					<AppIcon name="upload" class="h-4 w-4 shrink-0" />
					<span>{t('Choose file')}</span>
				</div>
				<input
					type="file"
					name="file"
					accept=".csv,text/csv,text/plain"
					required
					class="absolute inset-0 h-full w-full cursor-pointer opacity-0"
				/>
				<span class="field-hint block">
					{t(
						'Columns: date, title, amount, and optional type and category. English and Arabic headers are supported.'
					)}
				</span>
			</label>

			<label class="block sm:max-w-xs">
				<span class="field-label">{t('Date format')}</span>
				<select name="dateFormat" class="field">
					<option value="auto">{t('Auto-detect (YYYY-MM-DD)')}</option>
					<option value="dmy">{t('Day/Month/Year')}</option>
					<option value="mdy">{t('Month/Day/Year')}</option>
					<option value="ymd">{t('Year/Month/Day')}</option>
				</select>
			</label>

			<div class="space-y-3 border-t border-[var(--line)] pt-4">
				<label class="flex cursor-pointer items-start gap-3 text-sm">
					<input type="checkbox" name="dryRun" class="mt-1 h-4 w-4 shrink-0 cursor-pointer" />
					<span>
						<span class="block font-medium text-[var(--ink-2)]">
							{t('Preview only (dry run)')}
						</span>
						<span class="mt-0.5 block text-xs leading-relaxed text-[var(--muted)]">
							{t('Check the duplicate and invalid counts without saving anything.')}
						</span>
					</span>
				</label>

				<label class="flex cursor-pointer items-start gap-3 text-sm">
					<input
						type="checkbox"
						name="importDuplicates"
						class="mt-1 h-4 w-4 shrink-0 cursor-pointer"
					/>
					<span>
						<span class="block font-medium text-[var(--ink-2)]">
							{t('Import duplicates too')}
						</span>
						<span class="mt-0.5 block text-xs leading-relaxed text-[var(--muted)]">
							{t('Also import rows that match an existing transaction.')}
						</span>
					</span>
				</label>
			</div>

			<button type="submit" class="btn btn-primary w-full sm:w-auto">
				<AppIcon name="upload" class="h-4 w-4" />
				{t('Import CSV')}
			</button>
		</form>
	</section>

	{#if result}
		<section aria-live="polite" class="panel space-y-5">
			<div class="flex items-start justify-between gap-3">
				<div>
					<p class="kicker">{t('CSV import')}</p>
					<h2 class="section-title mt-1 text-xl">
						{result.dryRun ? t('Preview complete') : t('Import complete')}
					</h2>
					<p class="mt-1.5 text-sm leading-relaxed text-[var(--muted)]">
						{result.dryRun
							? t(
									'Nothing was saved. Run the import again without preview mode to save these rows.'
								)
							: t('Your new transactions are now available on the dashboard and reports.')}
					</p>
				</div>
				<span class="badge {result.dryRun ? 'badge-warning' : 'badge-income'} shrink-0">
					<AppIcon name={result.dryRun ? 'eye' : 'check'} class="h-3 w-3" />
					{result.dryRun ? t('Preview only (dry run)') : t('Import complete')}
				</span>
			</div>

			<dl
				class="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--line)] sm:grid-cols-4"
			>
				<div class="bg-[var(--raised)] p-3.5">
					<dt class="text-xs font-medium text-[var(--muted)]">{t('Rows read')}</dt>
					<dd class="mt-1 text-xl font-semibold text-[var(--ink)] tabular-nums">
						{numberFormatter.format(result.totalRows)}
					</dd>
				</div>
				<div class="bg-[var(--raised)] p-3.5">
					<dt class="text-xs font-medium text-[var(--muted)]">
						{result.dryRun ? t('Would import') : t('Imported')}
					</dt>
					<dd class="mt-1 text-xl font-semibold text-[var(--income)] tabular-nums">
						{numberFormatter.format(result.dryRun ? result.wouldImport : result.imported)}
					</dd>
				</div>
				<div class="bg-[var(--raised)] p-3.5">
					<dt class="text-xs font-medium text-[var(--muted)]">{t('Duplicates skipped')}</dt>
					<dd class="mt-1 text-xl font-semibold text-[var(--warning)] tabular-nums">
						{numberFormatter.format(result.duplicates)}
					</dd>
				</div>
				<div class="bg-[var(--raised)] p-3.5">
					<dt class="text-xs font-medium text-[var(--muted)]">{t('Invalid rows')}</dt>
					<dd class="mt-1 text-xl font-semibold text-[var(--expense)] tabular-nums">
						{numberFormatter.format(result.invalid)}
					</dd>
				</div>
			</dl>

			{#if !result.dryRun && result.imported > 0}
				<a href={resolve('/reports')} class="btn btn-secondary w-full sm:w-auto">
					<AppIcon name="reports" class="h-4 w-4" />
					{t('View reports')}
				</a>
			{/if}

			{#if result.duplicateRows.length > 0}
				<div class="space-y-2.5 border-t border-[var(--line)] pt-4">
					<h3 class="text-sm font-semibold text-[var(--ink)]">{t('Duplicate rows')}</h3>
					<div class="overflow-x-auto rounded-xl border border-[var(--line)]">
						<table class="w-full min-w-125 text-start text-sm">
							<thead class="bg-[var(--inset)] text-xs text-[var(--muted)]">
								<tr>
									<th scope="col" class="px-3 py-2.5 text-start font-semibold">{t('Row')}</th>
									<th scope="col" class="px-3 py-2.5 text-start font-semibold">{t('Date')}</th>
									<th scope="col" class="px-3 py-2.5 text-start font-semibold">{t('Title')}</th>
									<th scope="col" class="px-3 py-2.5 text-end font-semibold">
										{t('Amount')}
									</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-[var(--line)]">
								{#each result.duplicateRows as row (row.sourceRow)}
									<tr>
										<td class="px-3 py-2.5 text-xs text-[var(--muted)] tabular-nums">
											{numberFormatter.format(row.sourceRow)}
										</td>
										<td class="px-3 py-2.5 text-xs whitespace-nowrap text-[var(--ink-2)]">
											{formatDate(row.date)}
										</td>
										<td class="max-w-64 truncate px-3 py-2.5 text-[var(--ink)]">
											{row.title}
										</td>
										<td class="px-3 py-2.5 text-end whitespace-nowrap">
											<Money
												amount={row.amount}
												sign={row.type === 'income' ? 'income' : 'expense'}
												class="text-xs font-semibold {row.type === 'income'
													? 'text-[var(--income)]'
													: 'text-[var(--expense)]'}"
											/>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					{#if result.duplicates > result.duplicateRows.length}
						<p class="text-xs text-[var(--muted)]">{t('Showing the first 20 rows.')}</p>
					{/if}
				</div>
			{/if}

			{#if result.invalidRows.length > 0}
				<div class="space-y-2.5 border-t border-[var(--line)] pt-4">
					<h3 class="text-sm font-semibold text-[var(--ink)]">{t('Invalid rows')}</h3>
					<div class="overflow-x-auto rounded-xl border border-[var(--line)]">
						<table class="w-full min-w-75 text-start text-sm">
							<thead class="bg-[var(--inset)] text-xs text-[var(--muted)]">
								<tr>
									<th scope="col" class="px-3 py-2.5 text-start font-semibold">{t('Row')}</th>
									<th scope="col" class="px-3 py-2.5 text-start font-semibold">
										{t('Reason')}
									</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-[var(--line)]">
								{#each result.invalidRows as row (row.sourceRow)}
									<tr>
										<td class="px-3 py-2.5 text-xs text-[var(--muted)] tabular-nums">
											{numberFormatter.format(row.sourceRow)}
										</td>
										<td class="px-3 py-2.5 text-[var(--ink-2)]">
											{t(reasonLabels[row.reason] ?? 'Invalid row')}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
					{#if result.invalid > result.invalidRows.length}
						<p class="text-xs text-[var(--muted)]">{t('Showing the first 20 rows.')}</p>
					{/if}
				</div>
			{/if}
		</section>
	{/if}
</div>
