<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { enhance } from '$app/forms';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { navigating, page } from '$app/state';
	import { onMount, setContext, untrack } from 'svelte';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import Brand from '#lib/components/Brand.svelte';
	import MobileNav from '#lib/components/MobileNav.svelte';
	import NavigationProgress from '#lib/components/NavigationProgress.svelte';
	import PageSkeleton from '#lib/components/PageSkeleton.svelte';
	import SidebarNav from '#lib/components/SidebarNav.svelte';
	import ThemeControl from '#lib/components/ThemeControl.svelte';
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
<a href="#main-content" class="skip-link">{t('Skip to content')}</a>

{#if user}
	<div
		dir={locale === 'ar' ? 'rtl' : 'ltr'}
		class="app-shell lg:grid {sidebarCollapsed
			? 'lg:grid-cols-[76px_minmax(0,1fr)]'
			: 'lg:grid-cols-[264px_minmax(0,1fr)]'}"
	>
		<aside class="app-topbar">
			<div
				class="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-3 lg:mx-0 lg:max-w-none {sidebarCollapsed
					? 'lg:flex-col lg:gap-4'
					: ''}"
			>
				<a
					href={resolve('/')}
					class="brand min-w-0 rounded-lg {sidebarCollapsed ? 'brand-collapse-desktop' : ''}"
					aria-label={t('qirshly dashboard')}
				>
					<Brand />
				</a>

				<div
					class="flex shrink-0 items-center gap-1.5 {sidebarCollapsed
						? 'lg:flex-col lg:gap-2'
						: ''}"
				>
					<button
						type="button"
						class="btn btn-secondary btn-sm min-w-11 px-2.5"
						aria-label={locale === 'en' ? 'العربية' : 'English'}
						onclick={toggleLocale}
					>
						<span class="lg:hidden">{locale === 'en' ? 'العربية' : 'English'}</span>
						<span class="hidden lg:inline">
							{locale === 'en' ? 'العربية' : 'English'}
						</span>
					</button>
					<button
						type="button"
						class="btn-icon btn-icon-bordered hidden lg:inline-flex"
						aria-label={sidebarCollapsed ? t('Expand sidebar') : t('Collapse sidebar')}
						aria-controls="sidebar-navigation"
						aria-expanded={!sidebarCollapsed}
						onclick={toggleSidebar}
					>
						<AppIcon
							name="chevron-left"
							class="h-4 w-4 transition-transform {collapseIconFlipped ? 'rotate-180' : ''}"
						/>
					</button>
					<button
						type="button"
						class="btn-icon btn-icon-bordered lg:hidden"
						aria-label={mobileMenuOpen ? t('Close navigation menu') : t('Open navigation menu')}
						aria-controls={mobileMenuOpen ? 'mobile-navigation' : undefined}
						aria-expanded={mobileMenuOpen}
						onclick={() => (mobileMenuOpen = !mobileMenuOpen)}
					>
						<AppIcon name={mobileMenuOpen ? 'x' : 'menu'} class="h-5 w-5" />
					</button>
				</div>
			</div>

			<div id="sidebar-navigation" class="mt-6 hidden min-h-0 flex-1 overflow-y-auto lg:block">
				<SidebarNav {pathname} collapsed={sidebarCollapsed} variant="desktop" />
			</div>

			<div class="mt-4 hidden shrink-0 space-y-3 border-t border-line pt-4 lg:block">
				{#if sidebarCollapsed}
					<div class="flex justify-center">
						<ThemeControl compact />
					</div>
				{:else}
					<ThemeControl />
				{/if}

				<div class="account-chip {sidebarCollapsed ? 'justify-center px-0' : ''}">
					<span class="avatar" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
					<div class={sidebarCollapsed ? 'hidden' : 'min-w-0'}>
						<p class="truncate text-sm font-medium text-ink">{user.name}</p>
						<p class="text-xs text-muted">{t('Account settings')}</p>
					</div>
				</div>

				<form method="POST" action="/sign-out?/signOut" {@attach enhance()}>
					<button
						type="submit"
						aria-label={sidebarCollapsed ? t('Sign out') : undefined}
						class="btn btn-signout w-full {sidebarCollapsed ? 'px-0' : 'justify-start'}"
					>
						<AppIcon name="sign-out" class="h-4.5 w-4.5" />
						<span class={sidebarCollapsed ? 'sr-only' : ''}>{t('Sign out')}</span>
					</button>
				</form>
			</div>
		</aside>

		<MobileNav
			open={mobileMenuOpen}
			{pathname}
			userName={user.name}
			onClose={() => (mobileMenuOpen = false)}
		/>

		<main id="main-content" class="app-main overflow-x-clip" aria-busy={showSkeleton} tabindex="-1">
			<div class="page-wrap">
				{@render pageContent()}
			</div>
		</main>
	</div>
{:else}
	<div dir={locale === 'ar' ? 'rtl' : 'ltr'} class="public-shell flex flex-col">
		<header
			class="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between gap-2 px-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 sm:gap-3 sm:px-6 sm:pt-[calc(1.25rem+env(safe-area-inset-top))] sm:pb-5"
		>
			<a
				href={resolve('/')}
				class="brand min-w-0 shrink-0 rounded-lg"
				aria-label={t('qirshly home')}
			>
				<Brand showTagline={false} />
			</a>
			<nav
				class="flex min-w-0 items-center justify-end gap-1 text-sm sm:gap-2"
				aria-label={t('Account navigation')}
			>
				<a
					href={resolve('/contact')}
					class="btn btn-ghost btn-sm px-2.5 {pathname === '/contact'
						? 'hidden sm:inline-flex'
						: ''}"
					aria-label={t('Contact')}
					aria-current={pathname === '/contact' ? 'page' : undefined}
				>
					<AppIcon name="contact" class="h-4.5 w-4.5" />
					<span class="hidden sm:inline">{t('Contact')}</span>
				</a>
				<ThemeControl compact />
				<button
					type="button"
					class="btn btn-secondary btn-sm min-w-10 px-2 sm:min-w-11 sm:px-2.5"
					aria-label={locale === 'en' ? 'العربية' : 'English'}
					onclick={toggleLocale}
				>
					<span class="sm:hidden">{locale === 'en' ? 'ع' : 'EN'}</span>
					<span class="hidden sm:inline">{locale === 'en' ? 'العربية' : 'English'}</span>
				</button>
				{#if !isSignInPage && !isSignUpPage}
					<a href={resolve('/sign-in')} class="link hidden px-2 sm:inline">
						{t('Sign in')}
					</a>
				{/if}
				{#if isSignUpPage}
					<a href={resolve('/sign-in')} class="btn btn-primary btn-sm hidden px-3 sm:inline-flex">
						{t('Sign in')}
					</a>
				{:else if isSignInPage}
					<a href={resolve('/sign-up')} class="btn btn-primary btn-sm hidden px-3 sm:inline-flex">
						{t('Sign up')}
					</a>
				{:else}
					<a href={resolve('/sign-up')} class="btn btn-primary btn-sm px-2.5 sm:px-3">
						{t('Sign up')}
					</a>
				{/if}
			</nav>
		</header>
		<main
			id="main-content"
			class="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-x-clip px-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-6"
			aria-busy={showSkeleton}
			tabindex="-1"
		>
			{@render pageContent()}
		</main>
	</div>
{/if}
