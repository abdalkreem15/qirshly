<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { enhance } from '$app/forms';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import { onMount, setContext, untrack } from 'svelte';
	import MobileNav from '#lib/components/MobileNav.svelte';
	import NavIcon from '#lib/components/NavIcon.svelte';
	import NavigationProgress from '#lib/components/NavigationProgress.svelte';
	import PageSkeleton from '#lib/components/PageSkeleton.svelte';
	import SidebarNav from '#lib/components/SidebarNav.svelte';
	import {
		formatCurrency as formatMoney,
		isLocale,
		I18N_CONTEXT,
		LOCALE_COOKIE_NAME,
		type Locale,
		translate
	} from '#lib/i18n.js';
	import { SKELETON_DELAY_MS, SKELETON_MIN_DISPLAY_MS } from '#lib/loading.js';
	import { SIDEBAR_COOKIE_NAME } from '#lib/navigation.js';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	let user = $derived(data.user);
	let pathname = $derived(data.pathname);
	let isSignInPage = $derived(pathname === '/sign-in');
	let isSignUpPage = $derived(pathname === '/sign-up');
	let locale = $state<Locale>(untrack(() => data.locale));
	let sidebarCollapsed = $state<boolean>(untrack(() => data.sidebarCollapsed));
	let mobileMenuOpen = $state(false);
	let headerHeight = $state(68);

	let targetPathname = $derived(navigating.to?.url.pathname ?? page.url.pathname);
	let navigationPending = $derived(
		navigating.type !== null &&
			navigating.type !== 'leave' &&
			navigating.to !== null &&
			(navigating.from === null ||
				navigating.from.url.pathname !== navigating.to.url.pathname ||
				navigating.from.url.search !== navigating.to.url.search)
	);
	let showSkeleton = $state(false);
	let skeletonShownAt = 0;

	const t = (text: string, params?: Record<string, string | number>) =>
		translate(locale, text, params);

	setContext(I18N_CONTEXT, {
		get locale() {
			return locale;
		},
		t,
		formatCurrency: (amount: number) => formatMoney(amount, locale)
	});

	function persistCookie(name: string, value: string) {
		const secure = location.protocol === 'https:' ? '; secure' : '';
		document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax${secure}`;
	}

	function persistLocale(next: Locale) {
		localStorage.setItem('qirshly-locale', next);
		persistCookie(LOCALE_COOKIE_NAME, next);
	}

	function toggleSidebar() {
		sidebarCollapsed = !sidebarCollapsed;
		persistCookie(SIDEBAR_COOKIE_NAME, sidebarCollapsed ? 'collapsed' : 'expanded');
	}

	onMount(() => {
		// Migrate preferences saved before the locale cookie existed.
		const savedLocale = localStorage.getItem('qirshly-locale');
		if (isLocale(savedLocale) && savedLocale !== locale) {
			locale = savedLocale;
			persistLocale(savedLocale);
		}
	});

	afterNavigate(() => {
		mobileMenuOpen = false;
	});

	$effect(() => {
		let delayTimer: ReturnType<typeof setTimeout> | undefined;
		let minimumTimer: ReturnType<typeof setTimeout> | undefined;

		if (navigationPending) {
			mobileMenuOpen = false;

			if (!showSkeleton) {
				delayTimer = setTimeout(() => {
					skeletonShownAt = Date.now();
					showSkeleton = true;
				}, SKELETON_DELAY_MS);
			}
		} else if (showSkeleton) {
			const elapsed = Date.now() - skeletonShownAt;
			const remaining = Math.max(0, SKELETON_MIN_DISPLAY_MS - elapsed);

			if (remaining === 0) {
				showSkeleton = false;
			} else {
				minimumTimer = setTimeout(() => {
					showSkeleton = false;
				}, remaining);
			}
		}

		return () => {
			clearTimeout(delayTimer);
			clearTimeout(minimumTimer);
		};
	});

	$effect(() => {
		document.documentElement.lang = locale === 'ar' ? 'ar' : 'en';
		document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
	});

	function toggleLocale() {
		locale = locale === 'en' ? 'ar' : 'en';
		persistLocale(locale);
	}

	let collapseIconFlipped = $derived((locale === 'ar') !== sidebarCollapsed);
</script>

{#snippet pageContent()}
	{#if showSkeleton}
		<PageSkeleton pathname={targetPathname} />
	{:else}
		{@render children()}
	{/if}
{/snippet}

<svelte:head>
	<title>qirshly</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<span class="sr-only" role="status" aria-live="polite">
	{showSkeleton ? t('Loading…') : ''}
</span>
<NavigationProgress active={navigationPending} />

{#if user}
	<div
		dir={locale === 'ar' ? 'rtl' : 'ltr'}
		class="app-shell min-h-dvh text-slate-100 lg:grid {sidebarCollapsed
			? 'lg:grid-cols-[76px_1fr]'
			: 'lg:grid-cols-[264px_1fr]'}"
	>
		<aside
			bind:clientHeight={headerHeight}
			class="sticky top-0 z-50 border-b border-white/7 bg-slate-950/90 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 shadow-2xl shadow-black/10 backdrop-blur-xl lg:flex lg:h-screen lg:flex-col lg:overflow-hidden lg:border-e lg:border-b-0 lg:px-3 lg:pt-5 lg:pb-5"
		>
			<div
				class="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between lg:mx-0 lg:max-w-none {sidebarCollapsed
					? 'lg:flex-col lg:gap-3'
					: ''}"
			>
				<a
					href={resolve('/')}
					class="group flex items-center gap-3 {sidebarCollapsed ? 'lg:justify-center' : ''}"
					aria-label={t('qirshly dashboard')}
				>
					<span
						class="brand-mark flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-lg font-black text-white"
					>
						Q
					</span>
					<div class={sidebarCollapsed ? 'lg:hidden' : ''}>
						<p class="text-lg font-bold tracking-tight text-white">qirshly</p>
						<p class="hidden text-[11px] tracking-wide text-slate-500 lg:block">
							{t('MONEY, MADE CLEAR')}
						</p>
					</div>
				</a>

				<div class="flex items-center gap-2 {sidebarCollapsed ? 'lg:flex-col' : ''}">
					<button
						type="button"
						class="cursor-pointer rounded-lg border border-slate-700 px-3 py-2.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white lg:py-2"
						aria-label={locale === 'en' ? 'العربية' : 'English'}
						onclick={toggleLocale}
					>
						<span class="lg:hidden">{locale === 'en' ? 'العربية' : 'English'}</span>
						<span class="hidden lg:inline">
							{sidebarCollapsed
								? locale === 'en'
									? 'AR'
									: 'EN'
								: locale === 'en'
									? 'العربية'
									: 'English'}
						</span>
					</button>
					<button
						type="button"
						class="hidden h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-slate-700 text-slate-400 transition hover:bg-slate-800 hover:text-white lg:flex"
						aria-label={sidebarCollapsed ? t('Expand sidebar') : t('Collapse sidebar')}
						aria-controls="sidebar-navigation"
						aria-expanded={!sidebarCollapsed}
						onclick={toggleSidebar}
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							class="h-4 w-4 transition-transform {collapseIconFlipped ? 'rotate-180' : ''}"
						>
							<path
								d="M15 6 9 12l6 6"
								stroke="currentColor"
								stroke-width="1.8"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
					<button
						type="button"
						class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-slate-700 text-slate-300 transition hover:bg-slate-800 hover:text-white lg:hidden"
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
			</div>

			<div id="sidebar-navigation" class="mt-6 hidden min-h-0 flex-1 overflow-y-auto lg:block">
				<SidebarNav {pathname} collapsed={sidebarCollapsed} variant="desktop" />
			</div>

			<div class="mt-4 hidden shrink-0 border-t border-white/7 pt-4 lg:block">
				<div class="flex items-center gap-3 {sidebarCollapsed ? 'justify-center' : ''}">
					<span
						class="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-indigo-500/15 text-sm font-semibold text-indigo-300"
					>
						{user.name.charAt(0).toUpperCase()}
					</span>
					<div class={sidebarCollapsed ? 'hidden' : 'min-w-0'}>
						<p class="truncate text-sm font-medium text-slate-200">{user.name}</p>
						<p class="text-xs text-slate-500">{t('Account settings')}</p>
					</div>
				</div>

				<form method="POST" action="/sign-out?/signOut" use:enhance class="mt-3">
					<button
						type="submit"
						aria-label={sidebarCollapsed ? t('Sign out') : undefined}
						class="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
					>
						<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" class="h-4 w-4">
							<path
								d="M15 12H4m0 0 3.5-3.5M4 12l3.5 3.5M14 5h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-5"
								stroke="currentColor"
								stroke-width="1.7"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
						<span class={sidebarCollapsed ? 'sr-only' : ''}>{t('Sign out')}</span>
					</button>
				</form>
			</div>
		</aside>

		<MobileNav
			open={mobileMenuOpen}
			{pathname}
			userName={user.name}
			{headerHeight}
			onClose={() => (mobileMenuOpen = false)}
		/>

		<main
			class="min-w-0 overflow-x-clip px-4 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 lg:min-h-dvh lg:px-8 lg:pt-8 lg:pb-8"
			aria-busy={showSkeleton}
		>
			<div class="mx-auto w-full max-w-6xl">
				{@render pageContent()}
			</div>
		</main>
	</div>
{:else}
	<div
		dir={locale === 'ar' ? 'rtl' : 'ltr'}
		class="flex min-h-dvh flex-col bg-slate-950 bg-[radial-gradient(circle_at_top,rgba(79,70,229,0.16),transparent_38rem)] text-slate-100"
	>
		<header
			class="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 sm:gap-3 sm:px-6 sm:pt-[calc(1.25rem+env(safe-area-inset-top))] sm:pb-5"
		>
			<a
				href={resolve('/')}
				class="flex min-w-0 shrink-0 items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 sm:gap-3"
				aria-label={t('qirshly home')}
			>
				<span
					class="brand-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black text-white sm:h-10 sm:w-10 sm:rounded-[13px] sm:text-base"
				>
					Q
				</span>
				<span class="text-base font-bold text-white sm:text-lg">qirshly</span>
			</a>
			<nav
				class="flex items-center justify-end gap-1 text-sm sm:gap-2"
				aria-label={t('Account navigation')}
			>
				<a
					href={resolve('/contact')}
					class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 sm:h-auto sm:w-auto sm:gap-1.5 sm:px-2.5 sm:py-2"
					aria-label={t('Contact')}
					aria-current={pathname === '/contact' ? 'page' : undefined}
				>
					<span class="grid h-5 w-5 place-items-center text-indigo-300">
						<NavIcon name="contact" />
					</span>
					<span class="hidden sm:inline">{t('Contact')}</span>
				</a>
				<button
					type="button"
					class="inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-700 px-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 sm:h-auto sm:min-w-0 sm:px-3 sm:py-2"
					aria-label={locale === 'en' ? 'العربية' : 'English'}
					onclick={toggleLocale}
				>
					<span class="sm:hidden">{locale === 'en' ? 'AR' : 'EN'}</span>
					<span class="hidden sm:inline">{locale === 'en' ? 'العربية' : 'English'}</span>
				</button>
				{#if !isSignInPage && !isSignUpPage}
					<a
						href={resolve('/sign-in')}
						class="hidden rounded-md text-slate-400 transition hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 sm:inline"
					>
						{t('Sign in')}
					</a>
				{/if}
				{#if isSignUpPage}
					<a
						href={resolve('/sign-in')}
						class="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-2 text-xs font-medium whitespace-nowrap text-white transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 sm:h-auto sm:px-4 sm:py-2 sm:text-sm"
					>
						{t('Sign in')}
					</a>
				{:else}
					<a
						href={resolve('/sign-up')}
						class="inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-indigo-600 px-2 text-xs font-medium whitespace-nowrap text-white transition hover:bg-indigo-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-300 sm:h-auto sm:px-4 sm:py-2 sm:text-sm"
					>
						{t('Sign up')}
					</a>
				{/if}
			</nav>
		</header>
		<main
			class="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6"
			aria-busy={showSkeleton}
		>
			{@render pageContent()}
		</main>
	</div>
{/if}
