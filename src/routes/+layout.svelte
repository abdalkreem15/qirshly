<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { fade, fly } from 'svelte/transition';
	import { onMount, setContext, untrack } from 'svelte';
	import {
		formatCurrency as formatMoney,
		isLocale,
		I18N_CONTEXT,
		LOCALE_COOKIE_NAME,
		type Locale,
		translate
	} from '#lib/i18n.js';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	let user = $derived(data.user);
	let pathname = $derived(data.pathname);
	let mobileMenuOpen = $state(false);
	let locale = $state<Locale>(untrack(() => data.locale));

	const t = (text: string) => translate(locale, text);

	setContext(I18N_CONTEXT, {
		get locale() {
			return locale;
		},
		t,
		formatCurrency: (amount: number) => formatMoney(amount, locale)
	});

	function persistLocale(next: Locale) {
		localStorage.setItem('qirshly-locale', next);
		const secure = location.protocol === 'https:' ? '; secure' : '';
		document.cookie = `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
	}

	onMount(() => {
		// Migrate preferences saved before the locale cookie existed.
		const savedLocale = localStorage.getItem('qirshly-locale');
		if (isLocale(savedLocale) && savedLocale !== locale) {
			locale = savedLocale;
			persistLocale(savedLocale);
		}
	});

	$effect(() => {
		document.documentElement.lang = locale === 'ar' ? 'ar' : 'en';
		document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
	});

	function toggleLocale() {
		locale = locale === 'en' ? 'ar' : 'en';
		persistLocale(locale);
	}
</script>

<svelte:head>
	<title>qirshly</title>
	<link rel="icon" href={favicon} />
</svelte:head>

{#if user}
	<div
		dir={locale === 'ar' ? 'rtl' : 'ltr'}
		class="app-shell min-h-screen text-slate-100 lg:grid lg:grid-cols-[260px_1fr]"
	>
		<aside
			class="sticky top-0 z-50 border-b border-white/7 bg-slate-950/90 px-4 py-3 shadow-2xl shadow-black/10 backdrop-blur-xl lg:h-screen lg:border-r lg:border-b-0 lg:px-5 lg:py-6"
		>
			<div
				class="mx-auto max-w-6xl lg:flex lg:h-full lg:max-w-none lg:flex-col lg:items-stretch lg:justify-between"
			>
				<div class="flex items-center justify-between lg:block">
					<a
						href={resolve('/')}
						class="group flex items-center gap-3"
						aria-label={t('qirshly dashboard')}
					>
						<span
							class="brand-mark flex h-11 w-11 items-center justify-center rounded-[14px] text-lg font-black text-white"
						>
							Q
						</span>
						<div>
							<p class="text-lg font-bold tracking-tight text-white">qirshly</p>
							<p class="hidden text-[11px] tracking-wide text-slate-500 lg:block">
								{t('MONEY, MADE CLEAR')}
							</p>
						</div>
					</a>

					<div class="flex items-center gap-2">
						<button
							type="button"
							class="cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
							aria-label={locale === 'en' ? 'العربية' : 'English'}
							onclick={toggleLocale}
						>
							{locale === 'en' ? 'العربية' : 'English'}
						</button>
						<button
							type="button"
							class="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition hover:bg-slate-800 hover:text-white lg:hidden"
							aria-label={mobileMenuOpen ? t('Close navigation menu') : t('Open navigation menu')}
							aria-controls={mobileMenuOpen ? 'mobile-navigation' : undefined}
							aria-expanded={mobileMenuOpen}
							onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
						>
							{#if mobileMenuOpen}
								<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-5 w-5">
									<path
										d="m6 6 12 12M18 6 6 18"
										stroke="currentColor"
										stroke-width="1.8"
										stroke-linecap="round"
									/>
								</svg>
							{:else}
								<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-5 w-5">
									<path
										d="M4 7h16M4 12h16M4 17h16"
										stroke="currentColor"
										stroke-width="1.8"
										stroke-linecap="round"
									/>
								</svg>
							{/if}
						</button>
					</div>

					<nav class="mt-4 hidden gap-2 lg:flex lg:flex-col" aria-label={t('Main navigation')}>
						<a
							href={resolve('/')}
							aria-current={pathname === '/' ? 'page' : undefined}
							class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname ===
							'/'
								? 'nav-active font-medium text-white'
								: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
						>
							<span
								class="grid h-7 w-7 place-items-center rounded-lg {pathname === '/'
									? 'bg-indigo-500/15 text-indigo-300'
									: 'border border-slate-700/70 text-slate-500'}"
							>
								⌂
							</span>
							{t('Dashboard')}
						</a>
						<a
							href={resolve('/profile')}
							aria-current={pathname.startsWith('/profile') ? 'page' : undefined}
							class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname.startsWith(
								'/profile'
							)
								? 'nav-active font-medium text-white'
								: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
						>
							<span
								class="grid h-7 w-7 place-items-center rounded-lg {pathname.startsWith('/profile')
									? 'bg-indigo-500/15 text-indigo-300'
									: 'border border-slate-700/70 text-slate-500'}"
							>
								◎
							</span>
							{t('Profile')}
						</a>
						<a
							href={resolve('/reports')}
							aria-current={pathname.startsWith('/reports') ? 'page' : undefined}
							class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname.startsWith(
								'/reports'
							)
								? 'nav-active font-medium text-white'
								: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
						>
							<span
								class="grid h-7 w-7 place-items-center rounded-lg {pathname.startsWith('/reports')
									? 'bg-indigo-500/15 text-indigo-300'
									: 'border border-slate-700/70 text-slate-500'}"
							>
								▥
							</span>
							{t('Reports')}
						</a>
						<a
							href={resolve('/recurring')}
							aria-current={pathname.startsWith('/recurring') ? 'page' : undefined}
							class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname.startsWith(
								'/recurring'
							)
								? 'nav-active font-medium text-white'
								: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
						>
							<span
								class="grid h-7 w-7 place-items-center rounded-lg {pathname.startsWith('/recurring')
									? 'bg-indigo-500/15 text-indigo-300'
									: 'border border-slate-700/70 text-slate-500'}"
							>
								↻
							</span>
							{t('Recurring')}
						</a>
					</nav>
				</div>

				<div class="hidden items-center gap-3 lg:block">
					<a
						href={resolve('/profile')}
						class="block rounded-lg px-3 py-2 text-right transition hover:bg-slate-800"
					>
						<p class="max-w-36 truncate text-sm font-medium text-slate-200">{user.name}</p>
						<p class="text-xs text-slate-500">{t('Account settings')}</p>
					</a>

					<form method="POST" action="/sign-out?/signOut" use:enhance>
						<button
							type="submit"
							class="cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
						>
							{t('Sign out')}
						</button>
					</form>
				</div>
			</div>
		</aside>

		{#if mobileMenuOpen}
			<div
				id="mobile-navigation"
				transition:fly={{ x: -24, duration: 200 }}
				class="fixed top-17 bottom-0 left-0 z-40 w-[calc(100%-1rem)] max-w-sm space-y-3 overflow-y-auto rounded-r-2xl border-r border-slate-700/80 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl lg:hidden"
			>
				<nav class="grid gap-1" aria-label={t('Main navigation')}>
					<a
						href={resolve('/')}
						aria-current={pathname === '/' ? 'page' : undefined}
						onclick={() => (mobileMenuOpen = false)}
						class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname === '/'
							? 'nav-active font-medium text-white'
							: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
					>
						<span
							class="grid h-7 w-7 place-items-center rounded-lg {pathname === '/'
								? 'bg-indigo-500/15 text-indigo-300'
								: 'border border-slate-700/70 text-slate-500'}"
						>
							⌂
						</span>
						{t('Dashboard')}
					</a>
					<a
						href={resolve('/profile')}
						aria-current={pathname.startsWith('/profile') ? 'page' : undefined}
						onclick={() => (mobileMenuOpen = false)}
						class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname.startsWith(
							'/profile'
						)
							? 'nav-active font-medium text-white'
							: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
					>
						<span
							class="grid h-7 w-7 place-items-center rounded-lg {pathname.startsWith('/profile')
								? 'bg-indigo-500/15 text-indigo-300'
								: 'border border-slate-700/70 text-slate-500'}"
						>
							◎
						</span>
						{t('Profile')}
					</a>
					<a
						href={resolve('/reports')}
						aria-current={pathname.startsWith('/reports') ? 'page' : undefined}
						onclick={() => (mobileMenuOpen = false)}
						class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname.startsWith(
							'/reports'
						)
							? 'nav-active font-medium text-white'
							: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
					>
						<span
							class="grid h-7 w-7 place-items-center rounded-lg {pathname.startsWith('/reports')
								? 'bg-indigo-500/15 text-indigo-300'
								: 'border border-slate-700/70 text-slate-500'}"
						>
							▥
						</span>
						{t('Reports')}
					</a>
					<a
						href={resolve('/recurring')}
						aria-current={pathname.startsWith('/recurring') ? 'page' : undefined}
						onclick={() => (mobileMenuOpen = false)}
						class="flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition {pathname.startsWith(
							'/recurring'
						)
							? 'nav-active font-medium text-white'
							: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
					>
						<span
							class="grid h-7 w-7 place-items-center rounded-lg {pathname.startsWith('/recurring')
								? 'bg-indigo-500/15 text-indigo-300'
								: 'border border-slate-700/70 text-slate-500'}"
						>
							↻
						</span>
						{t('Recurring')}
					</a>
				</nav>
				<p class="px-3 text-sm text-slate-400">{user.name}</p>
				<form method="POST" action="/sign-out?/signOut" use:enhance>
					<button
						type="submit"
						class="w-full cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-left text-sm text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
					>
						{t('Sign out')}
					</button>
				</form>
			</div>
			<button
				type="button"
				aria-label={t('Close navigation menu')}
				transition:fade={{ duration: 150 }}
				class="fixed top-17 right-0 bottom-0 left-0 z-30 cursor-default bg-black/55 lg:hidden"
				onclick={() => (mobileMenuOpen = false)}
			></button>
		{/if}

		<main class="min-h-screen min-w-0 overflow-x-clip px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
			<div class="mx-auto max-w-6xl">
				{@render children()}
			</div>
		</main>
	</div>
{:else}
	<div
		dir={locale === 'ar' ? 'rtl' : 'ltr'}
		class="min-h-screen bg-slate-950 bg-[radial-gradient(circle_at_top,rgba(79,70,229,0.16),transparent_38rem)] text-slate-100"
	>
		<header class="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
			<a href={resolve('/')} class="flex items-center gap-3" aria-label={t('qirshly home')}>
				<span
					class="brand-mark flex h-10 w-10 items-center justify-center rounded-[13px] text-base font-black text-white"
				>
					Q
				</span>
				<span class="text-lg font-bold text-white">qirshly</span>
			</a>
			<nav class="flex items-center gap-3 text-sm" aria-label={t('Account navigation')}>
				<button
					type="button"
					class="cursor-pointer rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
					aria-label={locale === 'en' ? 'العربية' : 'English'}
					onclick={toggleLocale}
				>
					{locale === 'en' ? 'العربية' : 'English'}
				</button>
				<a href={resolve('/sign-in')} class="text-slate-400 transition hover:text-white">
					{t('Sign in')}
				</a>
				<a
					href={resolve('/sign-up')}
					class="rounded-lg bg-indigo-600 px-3 py-2 font-medium text-white transition hover:bg-indigo-500"
				>
					{t('Sign up')}
				</a>
			</nav>
		</header>
		<main class="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
			{@render children()}
		</main>
	</div>
{/if}
