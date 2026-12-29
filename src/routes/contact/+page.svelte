<script lang="ts">
	import { enhance } from '$app/forms';
	import { tick, untrack } from 'svelte';
	import {
		CONTACT_CATEGORIES,
		CONTACT_CATEGORY_LABEL_KEYS,
		CONTACT_ERROR_MESSAGES,
		CONTACT_MESSAGE_MAX_LENGTH,
		CONTACT_MESSAGE_MIN_LENGTH,
		countContactCharacters,
		type ContactCategory,
		type ContactErrorCode,
		type ContactField
	} from '#lib/contact.js';
	import {
		CONTACT_ATTACHMENT_ACCEPT,
		CONTACT_ATTACHMENT_CHUNK_BYTES,
		CONTACT_ATTACHMENT_FIELD,
		CONTACT_UPLOAD_TOKEN_FIELD,
		MAX_CONTACT_ATTACHMENT_BYTES,
		getContactAttachmentLabelKey,
		normalizeContactAttachmentMime
	} from '#lib/contact-attachment.js';
	import { getLocalization } from '#lib/i18n.js';

	interface ContactActionData {
		formError?: ContactErrorCode;
		fieldErrors?: Partial<Record<ContactField, ContactErrorCode>>;
		values?: {
			category: ContactCategory | '';
			message: string;
			replyEmail: string;
			replyEmailConfirmed: boolean;
		};
		retryAfterSeconds?: number;
	}

	interface ContactRetryResult {
		configured: boolean;
		claimed: number;
		sent: number;
		failed: number;
		errors: number;
	}

	interface ContactRetryActionData {
		scope: 'retryNotifications';
		retryError?: ContactErrorCode;
		retryResult?: ContactRetryResult;
	}

	type ContactFormResult = (ContactActionData & { scope?: undefined }) | ContactRetryActionData;

	interface ContactPageData {
		accountEmail: string;
		isAuthenticated: boolean;
		canRetryNotifications: boolean;
		sent: boolean;
		sentWithAttachment: boolean;
	}

	let {
		data,
		form
	}: {
		data: ContactPageData;
		form: ContactFormResult | null;
	} = $props();

	const localization = getLocalization();
	const { t } = localization;
	let locale = $derived(localization.locale);

	const submitForm = $derived(form && form.scope !== 'retryNotifications' ? form : null);
	const retryForm = $derived(form && form.scope === 'retryNotifications' ? form : null);
	const initialValues = untrack(() => submitForm?.values);
	const initialAccountEmail = untrack(() => data.accountEmail);
	let category = $state<ContactCategory | ''>(initialValues?.category ?? '');
	let message = $state(initialValues?.message ?? '');
	let replyEmail = $state(initialValues?.replyEmail ?? initialAccountEmail);
	let replyEmailConfirmed = $state(initialValues?.replyEmailConfirmed ?? false);
	let submitting = $state(false);
	let showSuccess = $state(untrack(() => data.sent));
	let sentWithAttachment = $state(untrack(() => data.sentWithAttachment));
	let localError = $state<ContactErrorCode | null>(null);
	let successPanel = $state<HTMLDivElement>();
	let errorPanel = $state<HTMLDivElement>();
	let retrying = $state(false);
	let retryClientError = $state<ContactErrorCode | null>(null);

	let attachmentFile = $state<File | null>(null);
	let attachmentPreviewUrl = $state<string | null>(null);
	let attachmentClientError = $state<ContactErrorCode | null>(null);
	let attachmentServerErrorCleared = $state(false);
	let attachmentUploading = $state(false);
	let attachmentUploadedChunks = $state(0);
	let attachmentTotalChunks = $state(0);
	let stagedUploadToken = $state<string | null>(null);
	let attachmentInput = $state<HTMLInputElement>();
	let uploadAbort: AbortController | null = null;
	let uploadSequence = 0;
	const retryErrorCode = $derived(
		retrying ? null : (retryClientError ?? retryForm?.retryError ?? null)
	);
	const retryResult = $derived(
		retrying || retryClientError ? null : (retryForm?.retryResult ?? null)
	);

	let handledSent = false;

	$effect(() => {
		const sent = data.sent;
		if (!sent) {
			handledSent = false;
			return;
		}
		if (handledSent) return;

		handledSent = true;
		category = '';
		message = '';
		replyEmail = data.accountEmail;
		replyEmailConfirmed = false;
		localError = null;
		sentWithAttachment = data.sentWithAttachment;
		clearAttachmentSelection();
		showSuccess = true;
		void tick().then(() => successPanel?.focus());
	});

	const reasons = [
		{
			title: 'Bug reports',
			description: 'Something is not working as expected.'
		},
		{
			title: 'Feature requests and suggestions',
			description: 'Ideas that would make qirshly more useful.'
		},
		{
			title: 'General inquiries',
			description: 'Questions about qirshly or how it works.'
		},
		{
			title: 'Feedback about qirshly',
			description: 'Tell me what you like or what could be better.'
		},
		{
			title: 'Or just to say hi!',
			description: 'A friendly hello is always welcome.'
		}
	];

	const trimmedMessage = $derived(message.trim());
	const messageLength = $derived(countContactCharacters(trimmedMessage));
	const messageTooLong = $derived(messageLength > CONTACT_MESSAGE_MAX_LENGTH);
	const numberFormatter = $derived(new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US'));
	const characterCountText = $derived(
		t('{{count}} / {{max}} characters', {
			count: numberFormatter.format(messageLength),
			max: numberFormatter.format(CONTACT_MESSAGE_MAX_LENGTH)
		})
	);

	const fieldErrors = $derived(submitting || localError ? {} : (submitForm?.fieldErrors ?? {}));
	const topErrorCode = $derived(submitting ? null : (localError ?? submitForm?.formError ?? null));
	const normalizedReplyEmail = $derived(replyEmail.trim().toLowerCase());
	const attachmentLabel = $derived(t(getContactAttachmentLabelKey(category)));
	const attachmentErrorCode = $derived(
		attachmentClientError ??
			(attachmentServerErrorCleared ? null : (fieldErrors.attachment ?? null))
	);
	const attachmentErrorText = $derived(
		attachmentErrorCode ? t(CONTACT_ERROR_MESSAGES[attachmentErrorCode]) : ''
	);
	const attachmentSizeText = $derived(
		attachmentFile ? formatAttachmentFileSize(attachmentFile.size) : ''
	);
	const attachmentProgressText = $derived(
		attachmentUploading
			? t('Uploading image… {{current}} of {{total}}', {
					current: numberFormatter.format(attachmentUploadedChunks),
					total: numberFormatter.format(attachmentTotalChunks)
				})
			: ''
	);
	const attachmentProgressPercent = $derived(
		attachmentTotalChunks > 0
			? Math.min(100, Math.round((attachmentUploadedChunks / attachmentTotalChunks) * 100))
			: 0
	);
	const attachmentRetryable = $derived(
		attachmentErrorCode === 'contact.errors.attachmentUpload' ||
			attachmentErrorCode === 'contact.errors.attachmentExpired'
	);
	const submitDisabled = $derived(
		submitting || attachmentUploading || Boolean(attachmentFile && !stagedUploadToken)
	);

	$effect(() => {
		const url = attachmentPreviewUrl;
		return () => {
			if (url) URL.revokeObjectURL(url);
		};
	});

	function formatAttachmentFileSize(bytes: number): string {
		if (bytes < 1024) {
			return t('{{size}} B', { size: numberFormatter.format(bytes) });
		}
		if (bytes < 1024 * 1024) {
			const kilobytes = bytes / 1024;
			const rounded = kilobytes >= 10 ? Math.round(kilobytes) : Number(kilobytes.toFixed(1));
			return t('{{size}} KB', { size: numberFormatter.format(rounded) });
		}
		const megabytes = Number((bytes / (1024 * 1024)).toFixed(1));
		return t('{{size}} MB', { size: numberFormatter.format(megabytes) });
	}

	function stopActiveUpload() {
		uploadSequence += 1;
		uploadAbort?.abort();
		uploadAbort = null;
		attachmentUploading = false;
		attachmentUploadedChunks = 0;
		attachmentTotalChunks = 0;
	}

	function clearAttachmentSelection(options: { keepFile?: boolean } = {}) {
		stopActiveUpload();
		attachmentPreviewUrl = null;
		stagedUploadToken = null;
		attachmentClientError = null;
		attachmentServerErrorCleared = true;
		if (!options.keepFile) {
			attachmentFile = null;
			if (attachmentInput) attachmentInput.value = '';
		}
	}

	function getClientAttachmentError(file: File): ContactErrorCode | null {
		if (file.size === 0) return 'contact.errors.attachmentEmpty';
		if (file.size > MAX_CONTACT_ATTACHMENT_BYTES) return 'contact.errors.attachmentTooLarge';

		const normalizedMime = normalizeContactAttachmentMime(file.type);
		if (file.type && !normalizedMime) return 'contact.errors.attachmentUnsupported';

		if (!file.type) {
			const extension = /\.([^.]+)$/.exec(file.name)?.[1]?.toLowerCase();
			if (extension && !['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(extension)) {
				return 'contact.errors.attachmentUnsupported';
			}
		}

		return null;
	}

	const uploadFailureCode = async (
		response: Response,
		fallback: ContactErrorCode
	): Promise<ContactErrorCode> => {
		let code: unknown;
		try {
			code = ((await response.json()) as { error?: unknown })?.error;
		} catch {
			// Ignore non-JSON error responses.
		}
		if (code === 'unsupported_mime') return 'contact.errors.attachmentUnsupported';
		if (code === 'expired' || response.status === 410) {
			return 'contact.errors.attachmentExpired';
		}
		if (code === 'invalid_token' || response.status === 404) {
			return 'contact.errors.attachmentExpired';
		}
		if (response.status === 413) return 'contact.errors.attachmentTooLarge';
		return fallback;
	};

	async function uploadAttachmentFile(file: File) {
		uploadAbort?.abort();
		const controller = new AbortController();
		uploadAbort = controller;
		const sequence = ++uploadSequence;

		attachmentUploading = true;
		attachmentClientError = null;
		attachmentServerErrorCleared = true;
		stagedUploadToken = null;
		attachmentUploadedChunks = 0;
		attachmentTotalChunks = Math.ceil(file.size / CONTACT_ATTACHMENT_CHUNK_BYTES);

		try {
			const startResponse = await fetch('/api/contact-upload', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Accept: 'application/json'
				},
				body: JSON.stringify({ size: file.size, mimeType: file.type || null }),
				signal: controller.signal
			});
			if (sequence !== uploadSequence) return;

			if (!startResponse.ok) {
				attachmentClientError = await uploadFailureCode(
					startResponse,
					'contact.errors.attachmentUpload'
				);
				attachmentUploading = false;
				uploadAbort = null;
				return;
			}

			const start = (await startResponse.json()) as { token?: unknown; chunkCount?: unknown };
			if (
				typeof start.token !== 'string' ||
				!/^[A-Za-z0-9_-]{43}$/.test(start.token) ||
				!Number.isInteger(start.chunkCount) ||
				Number(start.chunkCount) < 1
			) {
				throw new Error('Invalid upload start response.');
			}

			const totalChunks = Math.ceil(file.size / CONTACT_ATTACHMENT_CHUNK_BYTES);
			attachmentTotalChunks = totalChunks;
			let sealed = false;

			for (let index = 0; index < totalChunks; index += 1) {
				if (sequence !== uploadSequence) return;
				const startByte = index * CONTACT_ATTACHMENT_CHUNK_BYTES;
				const endByte = Math.min(file.size, startByte + CONTACT_ATTACHMENT_CHUNK_BYTES);
				const chunk = await file.slice(startByte, endByte).arrayBuffer();
				if (sequence !== uploadSequence) return;

				const chunkResponse = await fetch('/api/contact-upload', {
					method: 'PUT',
					headers: {
						'Content-Type': 'application/octet-stream',
						'x-contact-upload-token': start.token,
						'x-contact-chunk-index': String(index)
					},
					body: chunk,
					signal: controller.signal
				});
				if (sequence !== uploadSequence) return;

				if (!chunkResponse.ok) {
					attachmentClientError = await uploadFailureCode(
						chunkResponse,
						'contact.errors.attachmentUpload'
					);
					attachmentUploading = false;
					uploadAbort = null;
					return;
				}

				const chunkResult = (await chunkResponse.json().catch(() => null)) as {
					sealed?: unknown;
				} | null;
				attachmentUploadedChunks = index + 1;
				sealed = chunkResult?.sealed === true;
			}

			if (!sealed || sequence !== uploadSequence) {
				throw new Error('Upload was not sealed.');
			}

			stagedUploadToken = start.token;
			attachmentUploading = false;
			uploadAbort = null;
		} catch (caught) {
			if (sequence !== uploadSequence) return;
			attachmentUploading = false;
			uploadAbort = null;
			if (caught instanceof DOMException && caught.name === 'AbortError') return;
			attachmentClientError = 'contact.errors.attachmentUpload';
		}
	}

	function handleAttachmentChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		clearTransientFeedback();

		if (!file) return;
		// Clear the native input after taking the File reference so choosing the
		// same file again still emits a change event, including after retrying.
		input.value = '';

		stopActiveUpload();
		attachmentFile = file;
		attachmentPreviewUrl = null;
		stagedUploadToken = null;
		attachmentClientError = null;
		attachmentServerErrorCleared = true;

		const clientError = getClientAttachmentError(file);
		if (clientError) {
			attachmentClientError = clientError;
			return;
		}

		attachmentPreviewUrl = URL.createObjectURL(file);
		void uploadAttachmentFile(file);
	}

	function retryAttachmentUpload() {
		if (!attachmentFile || attachmentUploading) return;
		attachmentClientError = null;
		attachmentServerErrorCleared = true;
		void uploadAttachmentFile(attachmentFile);
	}

	const formatRetryAfter = (seconds: number): string => {
		let value: number;
		let unit: 'second' | 'minute' | 'hour';

		if (seconds < 60) {
			value = Math.max(1, Math.ceil(seconds));
			unit = 'second';
		} else if (seconds < 3600) {
			value = Math.ceil(seconds / 60);
			unit = 'minute';
		} else {
			value = Math.ceil(seconds / 3600);
			unit = 'hour';
		}

		return new Intl.RelativeTimeFormat(locale === 'ar' ? 'ar' : 'en', {
			numeric: 'always',
			style: 'long'
		}).format(value, unit);
	};

	const topErrorText = $derived.by(() => {
		const code = topErrorCode;
		if (!code) return '';
		const base = t(CONTACT_ERROR_MESSAGES[code]);

		if (
			code === 'contact.errors.rateLimited' &&
			!localError &&
			submitForm?.retryAfterSeconds !== undefined
		) {
			return `${base} ${t('You can try again {{when}}.', {
				when: formatRetryAfter(submitForm.retryAfterSeconds)
			})}`;
		}

		return base;
	});

	const fieldError = (field: ContactField): string =>
		fieldErrors[field] ? t(CONTACT_ERROR_MESSAGES[fieldErrors[field]]) : '';

	const clearTransientFeedback = () => {
		showSuccess = false;
	};

	const handleReplyEmailInput = () => {
		clearTransientFeedback();
		replyEmailConfirmed = false;
	};
</script>

<svelte:head>
	<title>{t('Contact Developer')} · qirshly</title>
</svelte:head>

<div class="mx-auto w-full max-w-5xl space-y-6">
	<header class="max-w-3xl">
		<p
			class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-indigo-300 uppercase"
		>
			<span class="h-px w-5 bg-indigo-400" aria-hidden="true"></span>
			{t('Get in touch')}
		</p>
		<h1 class="text-3xl font-bold tracking-tight text-white sm:text-4xl">
			{t('Contact Developer')}
		</h1>
		<p class="mt-3 text-lg font-medium text-slate-200">
			{t('We’d love to hear from you')}
		</p>
		<p class="mt-1.5 max-w-2xl text-sm leading-6 text-slate-400">
			{t(
				'Found a bug, have an idea, or just want to say hi? Send a message and it will go straight to the developer.'
			)}
		</p>
	</header>

	{#if data.canRetryNotifications}
		<section
			class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6"
			aria-labelledby="contact-notification-delivery-heading"
		>
			<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
				<div class="max-w-2xl">
					<h2
						id="contact-notification-delivery-heading"
						class="text-base font-semibold text-slate-100"
					>
						{t('Notification delivery')}
					</h2>
					<p class="mt-1 text-sm leading-5 text-slate-400">
						{t(
							'Pending and failed contact email notifications are retried automatically. You can retry them now if you need an immediate attempt.'
						)}
					</p>
				</div>
				<form
					method="POST"
					action="?/retryNotifications"
					use:enhance={({ cancel }) => {
						if (retrying) {
							cancel();
							return;
						}

						retrying = true;
						retryClientError = null;

						return async ({ result, update }) => {
							try {
								if (result.type === 'error') {
									retryClientError = 'contact.errors.unexpected';
								} else {
									await update();
								}
							} catch {
								retryClientError = 'contact.errors.network';
							} finally {
								retrying = false;
							}
						};
					}}
				>
					<button
						type="submit"
						disabled={retrying}
						aria-busy={retrying}
						class="inline-flex w-full cursor-pointer items-center justify-center rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:border-indigo-500/60 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-70 sm:w-auto sm:min-w-48"
					>
						{retrying ? t('Retrying…') : t('Retry notifications now')}
					</button>
				</form>
			</div>

			{#if retryErrorCode}
				<div
					role="alert"
					class="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm leading-5 text-rose-200"
				>
					{t(CONTACT_ERROR_MESSAGES[retryErrorCode])}
				</div>
			{/if}

			{#if retryResult}
				<div
					role="status"
					class="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm leading-5 text-emerald-200"
				>
					{#if retryResult.claimed === 0}
						{t('No eligible pending or failed notifications were found to retry.')}
					{:else}
						{t(
							'Contact notifications: {{claimed}} claimed, {{sent}} accepted by email provider, {{failed}} failed, {{errors}} errors.',
							{
								claimed: retryResult.claimed,
								sent: retryResult.sent,
								failed: retryResult.failed,
								errors: retryResult.errors
							}
						)}
					{/if}
				</div>
			{/if}
		</section>
	{/if}

	<div class="grid items-start gap-5 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-6">
		<aside class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6">
			<h2 class="text-sm font-semibold text-slate-200">{t('You can get in touch about:')}</h2>
			<ul class="mt-4 space-y-4">
				{#each reasons as reason (reason.title)}
					<li class="flex gap-3">
						<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" aria-hidden="true"
						></span>
						<div class="min-w-0">
							<p class="text-sm font-medium text-slate-200">{t(reason.title)}</p>
							<p class="mt-0.5 text-sm leading-5 text-slate-400">{t(reason.description)}</p>
						</div>
					</li>
				{/each}
			</ul>
			<p class="mt-5 border-t border-slate-800 pt-4 text-xs leading-5 text-slate-500">
				{t('Please do not include passwords or sensitive financial details.')}
			</p>
		</aside>

		<section class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6">
			<h2 class="text-lg font-semibold text-slate-100">{t('Send a message')}</h2>

			{#if showSuccess}
				<div
					bind:this={successPanel}
					role="status"
					aria-live="polite"
					tabindex="-1"
					class="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
				>
					<p class="text-sm font-semibold text-emerald-200">
						{sentWithAttachment ? t('Message and image received') : t('Message received')}
					</p>
					<p class="mt-1 text-sm leading-5 text-emerald-300/80">
						{sentWithAttachment
							? t(
									'Thank you for getting in touch. Your message and image were saved and the developer will see them.'
								)
							: t(
									'Thank you for getting in touch. Your message has been saved and the developer will see it.'
								)}
					</p>
				</div>
			{/if}

			{#if topErrorCode}
				<div
					bind:this={errorPanel}
					role="alert"
					tabindex="-1"
					class="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm leading-5 text-rose-200 outline-none focus-visible:ring-2 focus-visible:ring-rose-400/70"
				>
					{topErrorText}
				</div>
			{/if}

			<form
				method="POST"
				action="?/submit"
				enctype="multipart/form-data"
				class="relative mt-5 space-y-5"
				aria-busy={submitting || attachmentUploading}
				use:enhance={({ cancel }) => {
					if (submitting || attachmentUploading || Boolean(attachmentFile && !stagedUploadToken)) {
						cancel();
						return;
					}

					submitting = true;
					localError = null;
					showSuccess = false;
					attachmentServerErrorCleared = false;

					return async ({ result, update }) => {
						try {
							if (result.type === 'failure') {
								const failureData =
									'data' in result && result.data && typeof result.data === 'object'
										? (result.data as {
												fieldErrors?: Partial<Record<ContactField, ContactErrorCode>>;
											})
										: null;
								const attachmentError = failureData?.fieldErrors?.attachment;
								if (attachmentError && stagedUploadToken) {
									stagedUploadToken = null;
									attachmentClientError = attachmentError;
									attachmentServerErrorCleared = true;
								}
								await update({ reset: false });
								await tick();
								errorPanel?.focus();
							} else if (result.type === 'error') {
								localError = 'contact.errors.unexpected';
								showSuccess = false;
								await tick();
								errorPanel?.focus();
							} else {
								await update();
							}
						} catch {
							localError = 'contact.errors.network';
							showSuccess = false;
							await tick();
							errorPanel?.focus();
						} finally {
							submitting = false;
						}
					};
				}}
			>
				<div
					class="pointer-events-none absolute -start-[10000px] top-auto h-px w-px overflow-hidden"
					aria-hidden="true"
				>
					<label for="contact-website">Website</label>
					<input
						id="contact-website"
						type="text"
						name="website"
						tabindex="-1"
						autocomplete="off"
						aria-hidden="true"
					/>
				</div>

				<div>
					<label for="contact-category" class="mb-2 block text-sm font-medium text-slate-300">
						{t('Subject')}
					</label>
					<select
						id="contact-category"
						name="category"
						bind:value={category}
						required
						aria-invalid={Boolean(fieldErrors.category)}
						aria-describedby={fieldError('category') ? 'contact-category-error' : undefined}
						onchange={clearTransientFeedback}
						class="block w-full cursor-pointer rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-sm text-slate-100 transition focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none aria-invalid:border-rose-500/70"
					>
						<option value="" disabled>{t('Choose a subject')}</option>
						{#each CONTACT_CATEGORIES as option (option)}
							<option value={option}>{t(CONTACT_CATEGORY_LABEL_KEYS[option])}</option>
						{/each}
					</select>
					{#if fieldError('category')}
						<p id="contact-category-error" class="mt-2 text-sm text-rose-300">
							{fieldError('category')}
						</p>
					{/if}
				</div>

				<div>
					<label for="contact-message" class="mb-2 block text-sm font-medium text-slate-300">
						{t('Message')}
					</label>
					<textarea
						id="contact-message"
						name="message"
						bind:value={message}
						rows="8"
						required
						dir="auto"
						placeholder={t(
							'Tell me what happened, what you would like to see, or anything else on your mind…'
						)}
						aria-invalid={Boolean(fieldErrors.message)}
						aria-describedby="contact-message-help contact-message-count{fieldError('message')
							? ' contact-message-error'
							: ''}"
						oninput={clearTransientFeedback}
						class="block min-h-44 w-full resize-y rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-sm leading-6 text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none aria-invalid:border-rose-500/70"
					></textarea>
					<div class="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs">
						<span id="contact-message-help" class="text-slate-500">
							{t('At least {{min}} characters.', {
								min: numberFormatter.format(CONTACT_MESSAGE_MIN_LENGTH)
							})}
						</span>
						<span
							id="contact-message-count"
							class={messageTooLong ? 'font-medium text-rose-300' : 'text-slate-500'}
						>
							{characterCountText}
						</span>
					</div>
					{#if fieldError('message')}
						<p id="contact-message-error" class="mt-2 text-sm text-rose-300">
							{fieldError('message')}
						</p>
					{/if}
				</div>

				<div>
					<div class="mb-2 flex items-center justify-between gap-3">
						<label for="contact-attachment" class="text-sm font-medium text-slate-300">
							{attachmentLabel}
						</label>
						<span class="text-xs text-slate-500">{t('Optional')}</span>
					</div>
					<p id="contact-attachment-help" class="mb-2 text-xs leading-5 text-slate-500">
						{t('Accepted formats: JPEG, PNG, WebP, or GIF. Maximum size: 5 MB.')}
					</p>
					<input
						bind:this={attachmentInput}
						id="contact-attachment"
						type="file"
						name={stagedUploadToken ? undefined : CONTACT_ATTACHMENT_FIELD}
						accept={CONTACT_ATTACHMENT_ACCEPT}
						onchange={handleAttachmentChange}
						disabled={attachmentUploading}
						aria-invalid={Boolean(attachmentErrorCode)}
						aria-describedby="contact-attachment-help{attachmentErrorCode
							? ' contact-attachment-error'
							: ''}"
						class={attachmentFile
							? 'sr-only'
							: 'block w-full cursor-pointer rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-2.5 text-sm text-slate-400 transition file:me-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-slate-800 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-200 hover:file:bg-slate-700 disabled:cursor-wait disabled:opacity-60'}
					/>
					{#if stagedUploadToken}
						<input type="hidden" name={CONTACT_UPLOAD_TOKEN_FIELD} value={stagedUploadToken} />
					{/if}
					{#if attachmentFile}
						<div
							class="mt-3 flex items-start gap-3 rounded-xl border border-slate-700/80 bg-slate-950/60 p-3"
						>
							{#if attachmentPreviewUrl}
								<img
									src={attachmentPreviewUrl}
									alt={t('Selected image preview')}
									class="h-20 w-20 shrink-0 rounded-lg border border-slate-700 object-cover"
								/>
							{/if}
							<div class="min-w-0 flex-1 space-y-1">
								<p class="truncate text-sm text-slate-200" dir="auto">
									<span class="sr-only">{t('Selected image')}: </span>
									{attachmentFile.name}
								</p>
								<p class="text-xs text-slate-500">{attachmentSizeText}</p>
								{#if attachmentUploading}
									<p role="status" aria-live="polite" class="text-xs text-indigo-300">
										{attachmentProgressText}
									</p>
									<div
										role="progressbar"
										aria-label={attachmentProgressText}
										aria-valuemin="0"
										aria-valuemax={attachmentTotalChunks}
										aria-valuenow={attachmentUploadedChunks}
										class="h-1.5 overflow-hidden rounded-full bg-slate-800"
									>
										<div
											class="h-full rounded-full bg-indigo-500 transition-[width] motion-reduce:transition-none"
											style:width={`${attachmentProgressPercent}%`}
										></div>
									</div>
								{:else if stagedUploadToken}
									<p role="status" class="text-xs text-emerald-300">
										{t('Image ready to attach.')}
									</p>
								{:else if attachmentRetryable && attachmentFile}
									<button
										type="button"
										onclick={retryAttachmentUpload}
										class="cursor-pointer text-xs font-medium text-indigo-300 underline decoration-indigo-400/50 underline-offset-2 transition hover:text-indigo-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
									>
										{t('Try uploading again')}
									</button>
								{/if}
							</div>
							<div class="flex shrink-0 flex-col items-end gap-1.5">
								<button
									type="button"
									disabled={attachmentUploading}
									onclick={() => attachmentInput?.click()}
									class="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-50"
								>
									{t('Replace image')}
								</button>
								<button
									type="button"
									disabled={attachmentUploading}
									onclick={() => clearAttachmentSelection()}
									class="cursor-pointer rounded-md px-2 py-1 text-xs text-slate-400 transition hover:bg-rose-500/10 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-400 disabled:cursor-wait disabled:opacity-50"
								>
									{t('Remove image')}
								</button>
							</div>
						</div>
					{/if}
					{#if attachmentErrorText}
						<p id="contact-attachment-error" role="alert" class="mt-2 text-sm text-rose-300">
							{attachmentErrorText}
						</p>
					{/if}
				</div>

				<div>
					<div class="mb-2 flex items-center justify-between gap-3">
						<label for="contact-reply-email" class="text-sm font-medium text-slate-300">
							{t('Reply email')}
						</label>
						<span class="text-xs text-slate-500">{t('Optional')}</span>
					</div>
					<input
						id="contact-reply-email"
						type="email"
						name="replyEmail"
						bind:value={replyEmail}
						maxlength="254"
						inputmode="email"
						autocomplete="email"
						autocapitalize="none"
						spellcheck="false"
						dir="ltr"
						placeholder="name@example.com"
						aria-invalid={Boolean(fieldErrors.replyEmail)}
						aria-describedby="contact-reply-email-help{fieldError('replyEmail')
							? ' contact-reply-email-error'
							: ''}"
						oninput={handleReplyEmailInput}
						class="block w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3.5 py-3 text-start text-sm text-slate-100 transition placeholder:text-slate-600 focus:border-indigo-500 focus:ring-3 focus:ring-indigo-500/10 focus:outline-none aria-invalid:border-rose-500/70"
					/>
					<p id="contact-reply-email-help" class="mt-2 text-xs leading-5 text-slate-500">
						{data.isAuthenticated
							? t(
									'We prefilled your account email. Replace it if you would rather get a reply somewhere else.'
								)
							: t('Leave this field empty if you do not need a reply.')}
					</p>
					{#if fieldError('replyEmail')}
						<p id="contact-reply-email-error" class="mt-2 text-sm text-rose-300">
							{fieldError('replyEmail')}
						</p>
					{/if}
					{#if normalizedReplyEmail}
						<label
							for="contact-reply-email-confirm"
							class="mt-3 flex cursor-pointer items-start gap-2.5 text-sm leading-5 text-slate-300"
						>
							<input
								id="contact-reply-email-confirm"
								type="checkbox"
								name="replyEmailConfirmed"
								value="1"
								bind:checked={replyEmailConfirmed}
								required
								aria-invalid={Boolean(fieldErrors.replyEmailConfirmed)}
								aria-describedby={fieldError('replyEmailConfirmed')
									? 'contact-reply-email-confirm-error'
									: undefined}
								onchange={clearTransientFeedback}
								class="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-600 bg-slate-950 text-indigo-600 accent-indigo-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300"
							/>
							<span>{t('This is my email address')}</span>
						</label>
						{#if fieldError('replyEmailConfirmed')}
							<p id="contact-reply-email-confirm-error" class="mt-2 text-sm text-rose-300">
								{fieldError('replyEmailConfirmed')}
							</p>
						{/if}
					{/if}
				</div>

				<button
					type="submit"
					disabled={submitDisabled}
					aria-busy={submitting}
					class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-70 sm:w-auto sm:min-w-40"
				>
					{#if submitting}
						<svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							class="h-4 w-4 animate-spin motion-reduce:animate-none"
						>
							<circle
								cx="12"
								cy="12"
								r="9"
								stroke="currentColor"
								stroke-opacity="0.3"
								stroke-width="2.5"
							/>
							<path
								d="M21 12a9 9 0 0 0-9-9"
								stroke="currentColor"
								stroke-width="2.5"
								stroke-linecap="round"
							/>
						</svg>
						{t('Sending…')}
					{:else}
						{t('Send message')}
					{/if}
				</button>
			</form>
		</section>
	</div>
</div>
