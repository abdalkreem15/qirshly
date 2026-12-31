<script lang="ts">
	import { resolve } from '$app/paths';
	import { getLocalization } from '#lib/i18n.js';
	import {
		RECEIPT_FILE_ACCEPT,
		formatFileSize,
		prepareReceiptImage,
		type ReceiptSummary
	} from '#lib/receipts.js';
	import AppIcon from './AppIcon.svelte';

	interface Props {
		existingReceipt?: ReceiptSummary | null;
		transactionId?: string | null;
		processing?: boolean;
	}

	let {
		existingReceipt = null,
		transactionId = null,
		processing = $bindable(false)
	}: Props = $props();

	const { t } = getLocalization();

	let fileInput = $state<HTMLInputElement>();
	let previewUrl = $state<string | null>(null);
	let previewName = $state('');
	let previewSize = $state(0);
	let selectedFile = $state(false);
	let removeExisting = $state(false);
	let error = $state('');

	let existingUrl = $derived(
		transactionId && existingReceipt
			? resolve('/transactions/[id]/receipt', { id: transactionId })
			: null
	);

	$effect(() => {
		const url = previewUrl;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	function resetPreview() {
		previewUrl = null;
		previewName = '';
		previewSize = 0;
		selectedFile = false;
	}

	function clearSelection() {
		if (fileInput) fileInput.value = '';
		resetPreview();
		error = '';
	}

	async function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		error = '';

		if (!file) {
			resetPreview();
			return;
		}

		processing = true;
		try {
			const prepared = await prepareReceiptImage(file);
			const transfer = new DataTransfer();
			transfer.items.add(prepared);
			input.files = transfer.files;

			previewUrl = URL.createObjectURL(prepared);
			previewName = prepared.name;
			previewSize = prepared.size;
			selectedFile = true;
			removeExisting = false;
		} catch (err) {
			input.value = '';
			resetPreview();
			error = t(
				err instanceof Error ? err.message : 'Could not read that image. Try a different photo.'
			);
		} finally {
			processing = false;
		}
	}
</script>

<div class="space-y-2.5">
	<div>
		<p class="field-label">
			{t('Receipt')}
			<span class="font-normal text-muted">({t('Optional')})</span>
		</p>
		<p class="field-hint mt-1">
			{t('JPG, PNG, WebP, or GIF up to 1 MB. Large photos are compressed automatically.')}
		</p>
	</div>

	{#if existingReceipt && existingUrl && !selectedFile}
		<div
			class="receipt-tile flex items-center gap-3 rounded-xl border border-line bg-inset p-3 {removeExisting
				? 'receipt-tile-removing'
				: ''}"
		>
			<a href={existingUrl} target="_blank" rel="noreferrer" class="shrink-0">
				<img
					src={existingUrl}
					alt={t('Receipt preview')}
					class="h-16 w-16 rounded-lg border border-line object-cover"
				/>
			</a>

			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-medium text-ink">{existingReceipt.fileName}</p>
				<p class="text-xs text-muted">{formatFileSize(existingReceipt.byteSize)}</p>

				<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
					<label class="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-2">
						<input
							type="checkbox"
							name="removeReceipt"
							value="1"
							bind:checked={removeExisting}
							class="h-3.5 w-3.5 cursor-pointer"
						/>
						{t('Remove receipt')}
					</label>
				</div>
			</div>
		</div>
	{/if}

	{#if previewUrl}
		<div class="receipt-tile receipt-tile-ready flex items-center gap-3 rounded-xl border p-3">
			<img
				src={previewUrl}
				alt={t('Receipt preview')}
				class="h-16 w-16 shrink-0 rounded-lg border border-line object-cover"
			/>

			<div class="min-w-0 flex-1">
				<p class="truncate text-sm font-medium text-ink">{previewName}</p>
				<p class="text-xs text-muted">{formatFileSize(previewSize)}</p>
			</div>

			<button type="button" class="btn btn-ghost btn-sm shrink-0" onclick={clearSelection}>
				{t('Remove')}
			</button>
		</div>
	{/if}

	<label class="relative block">
		<span class="sr-only">{t('Receipt')}</span>
		<div
			class="field-file flex cursor-pointer items-center justify-center gap-2"
			aria-hidden="true"
		>
			<AppIcon name="upload" class="h-4 w-4" />
			<span>{t('Choose file')}</span>
		</div>
		<input
			bind:this={fileInput}
			type="file"
			name="receipt"
			accept={RECEIPT_FILE_ACCEPT}
			onchange={handleFileChange}
			disabled={processing}
			class="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-wait disabled:opacity-60"
		/>
	</label>

	{#if processing}
		<p class="receipt-status receipt-status-working" role="status">
			<AppIcon name="clock" class="h-3.5 w-3.5" />
			{t('Preparing image…')}
		</p>
	{:else if previewUrl && selectedFile}
		<p class="receipt-status receipt-status-success" role="status">
			<span class="receipt-status-icon" aria-hidden="true">
				<AppIcon name="check" class="h-3 w-3" />
			</span>
			{t('Receipt ready. It will be attached when you save.')}
		</p>
	{:else if existingReceipt && existingUrl && removeExisting}
		<p class="receipt-status receipt-status-removing" role="status">
			<span class="receipt-status-icon" aria-hidden="true">
				<AppIcon name="trash" class="h-3 w-3" />
			</span>
			{t('Receipt will be removed when you save.')}
		</p>
	{/if}

	{#if error}
		<p class="field-error" role="alert">{error}</p>
	{/if}
</div>
