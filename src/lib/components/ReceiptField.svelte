<script lang="ts">
	import { resolve } from '$app/paths';
	import { getLocalization } from '#lib/i18n.js';
	import {
		RECEIPT_FILE_ACCEPT,
		formatFileSize,
		prepareReceiptImage,
		type ReceiptSummary
	} from '#lib/receipts.js';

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

<div class="space-y-3">
	<div>
		<p class="block text-sm text-slate-300">
			{t('Receipt')}
			<span class="text-xs font-normal text-slate-500">({t('Optional')})</span>
		</p>
		<p class="mt-1 text-xs leading-relaxed text-slate-500">
			{t('JPG, PNG, WebP, or GIF up to 1 MB. Large photos are compressed automatically.')}
		</p>
	</div>

	{#if existingReceipt && existingUrl && !selectedFile}
		<div class="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
			<a href={existingUrl} target="_blank" rel="noreferrer" class="shrink-0">
				<img
					src={existingUrl}
					alt={t('Receipt preview')}
					class="h-16 w-16 rounded-lg border border-slate-800 object-cover"
				/>
			</a>

			<div class="min-w-0 flex-1">
				<p class="truncate text-sm text-slate-200">{existingReceipt.fileName}</p>
				<p class="text-xs text-slate-500">{formatFileSize(existingReceipt.byteSize)}</p>

				<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
					<label class="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-400">
						<input
							type="checkbox"
							name="removeReceipt"
							value="1"
							bind:checked={removeExisting}
							class="h-3.5 w-3.5 cursor-pointer rounded border-slate-600 bg-slate-900 accent-rose-500"
						/>
						{t('Remove receipt')}
					</label>
				</div>
			</div>
		</div>
	{/if}

	{#if previewUrl}
		<div class="flex items-center gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3">
			<img
				src={previewUrl}
				alt={t('Receipt preview')}
				class="h-16 w-16 shrink-0 rounded-lg border border-indigo-500/30 object-cover"
			/>

			<div class="min-w-0 flex-1">
				<p class="truncate text-sm text-slate-200">{previewName}</p>
				<p class="text-xs text-slate-500">{formatFileSize(previewSize)}</p>
			</div>

			<button
				type="button"
				class="shrink-0 cursor-pointer rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300"
				onclick={clearSelection}
			>
				{t('Remove')}
			</button>
		</div>
	{/if}

	<label class="block">
		<span class="sr-only">{t('Receipt')}</span>
		<input
			bind:this={fileInput}
			type="file"
			name="receipt"
			accept={RECEIPT_FILE_ACCEPT}
			onchange={handleFileChange}
			disabled={processing}
			class="block w-full cursor-pointer rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-400 transition file:me-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-700 disabled:cursor-wait disabled:opacity-60"
		/>
	</label>

	{#if processing}
		<p class="text-xs text-indigo-300" role="status">{t('Preparing image…')}</p>
	{/if}

	{#if error}
		<p class="text-xs text-rose-300" role="alert">{error}</p>
	{/if}
</div>
