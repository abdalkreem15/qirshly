<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { CONTACT_ERROR_MESSAGES, type ContactErrorCode } from '#lib/contact.js';
	import { getLocalization } from '#lib/i18n.js';

	interface VerifyPageData {
		token: string;
		tokenValid: boolean;
	}

	interface VerifyActionData {
		verificationError?: ContactErrorCode;
	}

	let { data, form }: { data: VerifyPageData; form: VerifyActionData | null } = $props();

	const localization = getLocalization();
	const { t } = localization;

	let verifying = $state(false);
	let localError = $state<ContactErrorCode | null>(null);

	const errorCode = $derived(
		verifying
			? null
			: (localError ??
					form?.verificationError ??
					(!data.tokenValid ? 'contact.errors.verificationInvalid' : null))
	);
	const errorText = $derived(errorCode ? t(CONTACT_ERROR_MESSAGES[errorCode]) : '');
</script>

<svelte:head>
	<title>{t('Verify reply email')} · qirshly</title>
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<header>
		<p
			class="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-indigo-300 uppercase"
		>
			<span class="h-px w-5 bg-indigo-400" aria-hidden="true"></span>
			{t('Contact Developer')}
		</p>
		<h1 class="text-3xl font-bold tracking-tight text-white sm:text-4xl">
			{t('Verify reply email')}
		</h1>
		<p class="mt-3 max-w-xl text-sm leading-6 text-slate-400">
			{t('Confirm that this address belongs to you so the developer can reply to it.')}
		</p>
	</header>

	<section class="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 sm:p-6">
		{#if errorCode}
			<div
				role="alert"
				class="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm leading-5 text-rose-200"
			>
				{errorText}
			</div>
		{/if}

		{#if data.tokenValid}
			<p class="text-sm leading-6 text-slate-300">
				{t(
					'Complete verification in the same browser where you are writing your message. Return to the contact page after verifying.'
				)}
			</p>

			<form
				method="POST"
				class="mt-5"
				aria-busy={verifying}
				use:enhance={() => {
					if (verifying) return;

					verifying = true;
					localError = null;

					return async ({ result, update }) => {
						try {
							if (result.type === 'failure') {
								await update();
							} else if (result.type === 'error') {
								localError = 'contact.errors.verificationUnexpected';
							} else {
								await update();
							}
						} catch {
							localError = 'contact.errors.verificationNetwork';
						} finally {
							verifying = false;
						}
					};
				}}
			>
				<input type="hidden" name="token" value={data.token} />
				<button
					type="submit"
					disabled={verifying}
					class="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 disabled:cursor-wait disabled:opacity-70 sm:w-auto sm:min-w-48"
				>
					{verifying ? t('Verifying…') : t('Verify email address')}
				</button>
			</form>
		{/if}

		<p class="mt-5 border-t border-slate-800 pt-4 text-sm">
			<a
				href={resolve('/contact')}
				class="font-medium text-indigo-300 underline decoration-indigo-500/40 underline-offset-4 transition hover:text-indigo-200"
			>
				{t('Back to Contact Developer')}
			</a>
		</p>
	</section>
</div>
