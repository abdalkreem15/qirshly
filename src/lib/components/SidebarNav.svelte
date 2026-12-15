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
	{@const active = isNavItemActive(item, pathname)}
	<a
		href={navHref(item.href)}
		aria-current={active ? 'page' : undefined}
		aria-label={collapsed ? t(item.label) : undefined}
		title={collapsed ? t(item.label) : undefined}
		onclick={onNavigate}
		class="group relative flex items-center gap-3 rounded-xl py-3 text-sm transition {collapsed
			? 'justify-center px-0'
			: 'px-3'} {active
			? 'nav-active font-medium text-white'
			: 'text-slate-400 hover:bg-white/4 hover:text-white'}"
	>
		<span
			class="grid h-7 w-7 shrink-0 place-items-center rounded-lg {active
				? 'bg-indigo-500/15 text-indigo-300'
				: 'border border-slate-700/70 text-slate-500 group-hover:text-slate-300'}"
		>
			<NavIcon name={item.icon} />
		</span>
		{#if !collapsed}
			<span class="truncate">{t(item.label)}</span>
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
		<div class="my-2 h-px bg-white/7" aria-hidden="true"></div>
		{#each accountItems as item (item.href)}
			{@render navLink(item)}
		{/each}
	{/if}
</nav>
