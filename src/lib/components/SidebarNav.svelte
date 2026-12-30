<script lang="ts">
	import { resolve } from '$app/paths';
	import { getLocalization } from '#lib/i18n.js';
	import {
		isNavItemActive,
		NAV_ITEMS,
		type NavHref,
		type NavItem,
		type NavVariant
	} from '#lib/navigation.js';
	import NavIcon from './NavIcon.svelte';

	interface Props {
		pathname: string;
		collapsed?: boolean;
		variant?: NavVariant;
		onNavigate?: () => void;
	}

	let { pathname, collapsed = false, variant = 'desktop', onNavigate }: Props = $props();
	const { t } = getLocalization();

	const navHref = (href: NavHref) => {
		switch (href) {
			case '/':
				return resolve('/');
			case '/reports':
				return resolve('/reports');
			case '/recurring':
				return resolve('/recurring');
			case '/contact':
				return resolve('/contact');
			case '/profile':
				return resolve('/profile');
		}
	};

	const mainItems = NAV_ITEMS.filter((item) => item.section === 'main');
	const accountItems = NAV_ITEMS.filter((item) => item.section === 'account');
</script>

{#snippet navLink(item: NavItem)}
	<a
		href={navHref(item.href)}
		aria-current={isNavItemActive(item, pathname) ? 'page' : undefined}
		aria-label={collapsed ? t(item.label) : undefined}
		title={collapsed ? t(item.label) : undefined}
		onclick={onNavigate}
		class="nav-link {collapsed ? 'justify-center px-0' : ''}"
	>
		<span class="nav-glyph grid h-6 w-6 shrink-0 place-items-center">
			<NavIcon name={item.icon} />
		</span>
		{#if !collapsed}
			<span class="truncate">{t(item.label)}</span>
		{:else}
			<span class="sr-only">{t(item.label)}</span>
		{/if}
	</a>
{/snippet}

<nav
	aria-label={t('Main navigation')}
	class={variant === 'desktop' ? 'flex flex-col gap-1' : 'grid gap-1'}
>
	{#each mainItems as item (item.href)}
		{@render navLink(item)}
	{/each}

	{#if accountItems.length > 0}
		<div class="my-2 h-px bg-[var(--line)]" aria-hidden="true"></div>
		{#each accountItems as item (item.href)}
			{@render navLink(item)}
		{/each}
	{/if}
</nav>
