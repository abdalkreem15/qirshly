<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount, tick, untrack } from 'svelte';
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
	import { getLocalization } from '#lib/i18n.js';

	interface ContactActionData {
		formError?: ContactErrorCode;
		fieldErrors?: Partial<Record<ContactField, ContactErrorCode>>;
		values?: {
			category: ContactCategory | '';
			message: string;
			replyEmail: string;
		};
		retryAfterSeconds?: number;
		proofRejected?: boolean;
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

	interface ContactVerificationActionData {
		scope: 'verification';
		verificationError?: ContactErrorCode;
		verificationSent?: boolean;
		retryAfterSeconds?: number;
		values?: { replyEmail: string };
	}

	type ContactFormResult =
		| (ContactActionData & { scope?: undefined })
		| ContactRetryActionData
		| ContactVerificationActionData;

	interface ContactPageData {
		accountEmail: string;
		isAuthenticated: boolean;
		canRetryNotifications: boolean;
		sent: boolean;
		verifiedReplyEmail: string | null;
		emailVerificationAvailable: boolean;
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

	const submitForm = $derived(form && form.scope === undefined ? form : null);
	const retryForm = $derived(form && form.scope === 'retryNotifications' ? form : null);
	const verificationForm = $derived(form && form.scope === 'verification' ? form : null);
	const initialValues = untrack(() => submitForm?.values);
	const initialAccountEmail = untrack(() => data.accountEmail);
	const initialVerifiedEmail = untrack(() => data.verifiedReplyEmail);
	let category = $state<ContactCategory | ''>(initialValues?.category ?? '');
	let message = $state(initialValues?.message ?? '');
	let replyEmail = $state(initialValues?.replyEmail ?? initialVerifiedEmail ?? initialAccountEmail);
	let submitting = $state(false);
	let verifyingEmail = $state(false);
	let verificationError = $state<ContactErrorCode | null>(null);
	let verificationCleared = $state(false);
	let showSuccess = $state(untrack(() => data.sent));
	let localError = $state<ContactErrorCode | null>(null);
	let successPanel = $state<HTMLDivElement>();
	let errorPanel = $state<HTMLDivElement>();
	let retrying = $state(false);
	let retryClientError = $state<ContactErrorCode | null>(null);
	const retryErrorCode = $derived(
		retrying ? null : (retryClientError ?? retryForm?.retryError ?? null)
	);
	const retryResult = $derived(
		retrying || retryClientError ? null : (retryForm?.retryResult ?? null)
	);

	let handledSent = false;
	let previousVerifiedEmail = untrack(() => data.verifiedReplyEmail);
	let verifiedEmail = $state<string | null>(untrack(() => data.verifiedReplyEmail));

	$effect(() => {
		const verified = data.verifiedReplyEmail;
		if (verified === previousVerifiedEmail) return;
		previousVerifiedEmail = verified;
		verifiedEmail = verified;

		if (verified) {
			replyEmail = verified;
			verificationError = null;
			verificationCleared = true;
			showSuccess = false;
		}
	});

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
		localError = null;
		verificationError = null;
		verificationCleared = true;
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
	const isReplyEmailVerified = $derived(
		Boolean(normalizedReplyEmail) && normalizedReplyEmail === verifiedEmail
	);
	const verificationErrorCode = $derived.by(() => {
		if (verifyingEmail) return null;
		if (verificationError) return verificationError;
		if (verificationCleared) return null;
		return verificationForm?.verificationError ?? null;
	});
	const verificationSent = $derived(
		!verifyingEmail &&
			!verificationErrorCode &&
			!verificationCleared &&
			verificationForm?.verificationSent === true
	);
	const verificationSentEmail = $derived(
		verificationForm?.values?.replyEmail ?? normalizedReplyEmail
	);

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
		verificationError = null;
		verificationCleared = true;
	};

	onMount(() => {
		// A verification link may be opened in another tab of the same browser
		// session. Refresh the proof state when the user returns to this tab so
		// the status badge and prefill stay accurate.
		const refreshProof = () => {
			if (document.visibilityState !== 'visible') return;
			if (!normalizedReplyEmail || isReplyEmailVerified) return;
			if (submitting || verifyingEmail) return;
			void invalidateAll().catch(() => {});
		};

		window.addEventListener('focus', refreshProof);
		document.addEventListener('visibilitychange', refreshProof);
		return () => {
			window.removeEventListener('focus', refreshProof);
			document.removeEventListener('visibilitychange', refreshProof);
		};
	});
</script>

<svelte:head>
	<title>{t('Contact Developer')} · qirshly</title>
</svelte:head>

<div class="mx-auto max-w-5xl space-y-6">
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
							'Contact notifications: {{claimed}} claimed, {{sent}} sent, {{failed}} failed, {{errors}} errors.',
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
					<p class="text-sm font-semibold text-emerald-200">{t('Message received')}</p>
					<p class="mt-1 text-sm leading-5 text-emerald-300/80">
						{t(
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
				class="relative mt-5 space-y-5"
				aria-busy={submitting}
				use:enhance={({ action, cancel }) => {
					if (action.href.includes('/requestVerification')) {
						if (verifyingEmail || submitting) {
							cancel();
							return;
						}

						verifyingEmail = true;
						verificationError = null;
						verificationCleared = false;
						showSuccess = false;

						return async ({ result, update }) => {
							try {
								if (result.type === 'failure') {
									await update({ reset: false });
									await tick();
								} else if (result.type === 'error') {
									verificationError = 'contact.errors.verificationUnexpected';
								} else {
									await update({ reset: false });
								}
							} catch {
								verificationError = 'contact.errors.verificationNetwork';
							} finally {
								verifyingEmail = false;
							}
						};
					}

					if (submitting || verifyingEmail) {
						cancel();
						return;
					}

					submitting = true;
					localError = null;
					showSuccess = false;

					return async ({ result, update }) => {
						try {
							if (result.type === 'failure') {
								await update({ reset: false });
								if (
									result.data &&
									typeof result.data === 'object' &&
									'proofRejected' in result.data &&
									result.data.proofRejected === true
								) {
									verifiedEmail = null;
								}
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
					<div class="mb-2 flex flex-wrap items-center justify-between gap-2">
						<label for="contact-reply-email" class="text-sm font-medium text-slate-300">
							{t('Reply email')}
						</label>
						<div class="flex items-center gap-2">
							<span class="text-xs text-slate-500">{t('Optional')}</span>
							{#if normalizedReplyEmail}
								<span
									class={isReplyEmailVerified
										? 'inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200'
										: 'inline-flex items-center rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-300'}
								>
									{isReplyEmailVerified ? t('Verified') : t('Not verified')}
								</span>
							{:else}
								<span class="text-xs text-slate-500">{t('No reply email provided')}</span>
							{/if}
						</div>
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
						{#if normalizedReplyEmail}
							{#if isReplyEmailVerified}
								{t(
									'This address is verified for replies. Finish your message and send it in this browser.'
								)}
							{:else if !data.emailVerificationAvailable}
								{t(
									'Email verification is unavailable right now. Leave this field empty to send without a reply address.'
								)}
							{:else if data.isAuthenticated && normalizedReplyEmail === data.accountEmail
										.trim()
										.toLowerCase()}
								{t(
									'Your account email is not automatically verified for replies. Verify it to receive a response, or clear this field.'
								)}
							{:else}
								{t('Verification must be completed and the message sent in the same browser.')}
							{/if}
						{:else if data.isAuthenticated}
							{t(
								'We prefilled your account email. Replace it if you would rather get a reply somewhere else.'
							)}
						{:else}
							{t('Leave this field empty if you do not need a reply.')}
						{/if}
					</p>
					{#if fieldError('replyEmail')}
						<p id="contact-reply-email-error" class="mt-2 text-sm text-rose-300">
							{fieldError('replyEmail')}
						</p>
					{/if}

					{#if normalizedReplyEmail && !isReplyEmailVerified && data.emailVerificationAvailable}
						<button
							type="submit"
							formaction="?/requestVerification"
							formmethod="POST"
							formnovalidate
							disabled={verifyingEmail || submitting}
							class="mt-3 inline-flex w-full cursor-pointer items-center justify-center rounded-xl border border-indigo-500/40 bg-indigo-500/10 px-4 py-2.5 text-sm font-semibold text-indigo-200 transition hover:border-indigo-400/70 hover:bg-indigo-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-70 sm:w-auto sm:min-w-40"
						>
							{#if verifyingEmail}
								{t('Sending verification…')}
							{:else if verificationSent}
								{t('Resend verification email')}
							{:else}
								{t('Verify email')}
							{/if}
						</button>
					{/if}

					{#if verificationErrorCode}
						<p role="alert" class="mt-2 text-sm text-rose-300">
							{t(CONTACT_ERROR_MESSAGES[verificationErrorCode])}
						</p>
					{/if}

					{#if verificationSent}
						<div
							role="status"
							aria-live="polite"
							class="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm leading-5 text-emerald-200"
						>
							<p class="font-semibold">{t('Verification email sent')}</p>
							<p class="mt-1 text-emerald-300/80">
								{t('Verification email sent to {{email}}.', {
									email: verificationSentEmail
								})}
							</p>
							<p class="mt-1 text-emerald-300/80">
								{t(
									'Check your inbox and open the verification link in the same browser where you are sending this message. The link and browser verification expire after 30 minutes and can only be used once.'
								)}
							</p>
						</div>
					{/if}
				</div>

				<button
					type="submit"
					disabled={submitting || verifyingEmail}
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
