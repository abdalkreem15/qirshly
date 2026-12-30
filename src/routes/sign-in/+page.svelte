<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { tick, untrack } from 'svelte';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { getLocalization } from '#lib/i18n.js';

	interface ActionFormResult {
		error?: string;
		name?: string;
	}

	let { data, form }: { data: { deleted: boolean }; form: ActionFormResult | null } = $props();
	const { t } = getLocalization();

	let name = $state(untrack(() => form?.name ?? ''));
	let password = $state('');
	let errorPanel = $state<HTMLDivElement>();
</script>

<div class="flex flex-1 flex-col py-4 sm:py-8">
	<div
		class="mx-auto my-auto grid w-full max-w-4xl overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--shadow-float)] md:grid-cols-[0.92fr_1.08fr]"
	>
		<section
			class="relative hidden flex-col justify-between overflow-hidden bg-[var(--ink)] p-8 text-[var(--canvas)] md:flex"
		>
			<div
				class="pointer-events-none absolute inset-0 opacity-20"
				aria-hidden="true"
				style="background-image: linear-gradient(to right, currentColor 1px, transparent 1px); background-size: 3.5rem 100%;"
			></div>
			<div
				class="pointer-events-none absolute -end-16 -top-20 h-64 w-64 rounded-full opacity-15"
				style="background: radial-gradient(circle, var(--accent-bright), transparent 68%);"
				aria-hidden="true"
			></div>

			<div class="relative flex items-center gap-2">
				<span class="h-px w-6 bg-[var(--accent-bright)]" aria-hidden="true"></span>
				<p class="kicker" style="color: inherit">
					{t('Personal finance, simplified')}
				</p>
			</div>

			<div class="relative py-10">
				<p class="display-title" style="color: inherit">
					{t('Know where every qirsh goes.')}
				</p>
				<p class="mt-4 max-w-sm text-sm leading-relaxed opacity-75">
					{t(
						'Track spending, build savings, and keep your monthly budget moving in the right direction.'
					)}
				</p>
			</div>

			<div
				class="relative flex items-center gap-3 border-t border-[color-mix(in_srgb,currentColor_20%,transparent)] pt-4 text-xs opacity-65"
			>
				<AppIcon name="wallet" class="h-4 w-4" />
				<span>{t('qirshly budget workspace')}</span>
			</div>
		</section>

		<section class="p-5 sm:p-9">
			<div class="mb-6 sm:mb-8">
				<p class="kicker flex items-center gap-2">
					<span class="h-px w-5 bg-[var(--accent)]" aria-hidden="true"></span>
					{t('Welcome back')}
				</p>
				<h1 class="display-title mt-2">{t('Sign in to qirshly')}</h1>
			</div>

			{#if data.deleted}
				<div role="status" class="notice notice-success mb-4 sm:mb-5">
					<AppIcon name="check" class="mt-0.5 h-4 w-4 shrink-0" />
					<p>{t('Your account has been deleted.')}</p>
				</div>
			{/if}

			{#if form?.error}
				<div
					bind:this={errorPanel}
					role="alert"
					tabindex="-1"
					class="notice notice-error mb-4 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] sm:mb-5"
				>
					<AppIcon name="alert" class="mt-0.5 h-4 w-4 shrink-0" />
					<p class="min-w-0">{t(form.error)}</p>
				</div>
			{/if}

			<form
				method="POST"
				action="?/signin"
				class="space-y-4 sm:space-y-5"
				{@attach enhance(() => {
					return async ({ result, update }) => {
						if (result.type === 'failure') {
							await update({ reset: false });
							await tick();
							errorPanel?.focus();
						} else {
							await update();
						}
					};
				})}
			>
				<div>
					<label for="signin-name" class="field-label">{t('Name or email')}</label>
					<input
						id="signin-name"
						type="text"
						name="name"
						bind:value={name}
						required
						autocomplete="username"
						autocapitalize="none"
						autocorrect="off"
						spellcheck="false"
						placeholder={t('Your name or email')}
						class="field"
					/>
				</div>

				<div>
					<label for="signin-password" class="field-label">{t('Password')}</label>
					<input
						id="signin-password"
						type="password"
						name="password"
						bind:value={password}
						required
						autocomplete="current-password"
						placeholder="••••••••"
						class="field"
					/>
				</div>

				<button type="submit" class="btn btn-primary min-h-12 w-full">
					<AppIcon name="lock" class="h-4 w-4" />
					{t('Sign in')}
				</button>
			</form>

			<p
				class="mt-5 border-t border-[var(--line)] pt-5 text-center text-sm text-[var(--muted)] sm:mt-7"
			>
				<span>{t("Don't have an account?")}</span>
				<a
					href={resolve('/sign-up')}
					class="link ms-1 inline-flex min-h-11 items-center sm:min-h-0"
				>
					{t('Sign up')}
				</a>
			</p>
		</section>
	</div>
</div>
