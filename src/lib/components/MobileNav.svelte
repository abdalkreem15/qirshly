<script lang="ts">
	import { enhance } from '$app/forms';
	import { fade, fly } from 'svelte/transition';
	import { getLocalization } from '#lib/i18n.js';
	import SidebarNav from './SidebarNav.svelte';

	interface Props {
		open: boolean;
		pathname: string;
		userName: string;
		headerHeight: number;
		onClose: () => void;
	}

	let { open, pathname, userName, headerHeight, onClose }: Props = $props();

	const localization = getLocalization();
	const { t } = localization;
	let locale = $derived(localization.locale);

	let panel = $state<HTMLDivElement | undefined>(undefined);
	let previousFocus: HTMLElement | null = null;

	$effect(() => {
		if (!open || !panel) return;

		const panelElement = panel;

		if (document.activeElement instanceof HTMLElement) {
			previousFocus = document.activeElement;
		}

		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		const focusableSelector =
			'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
		const getFocusable = () =>
			Array.from(panelElement.querySelectorAll<HTMLElement>(focusableSelector));

		getFocusable()[0]?.focus();

		function onKeydown(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				event.preventDefault();
				onClose();
				return;
			}

			if (event.key !== 'Tab') return;

			const focusable = getFocusable();
			if (focusable.length === 0) return;

			const first = focusable[0];
			const last = focusable[focusable.length - 1];

			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			}
		}

		window.addEventListener('keydown', onKeydown);

		return () => {
			window.removeEventListener('keydown', onKeydown);
			document.body.style.overflow = previousOverflow;
			const target = previousFocus;
			previousFocus = null;
			requestAnimationFrame(() => target?.focus());
		};
	});
</script>

{#if open}
	<button
		type="button"
		aria-label={t('Close navigation menu')}
		transition:fade={{ duration: 150 }}
		class="fixed inset-x-0 bottom-0 z-30 cursor-default bg-black/55 lg:hidden"
		style:top={`${headerHeight}px`}
		onclick={onClose}
	></button>

	<div
		bind:this={panel}
		id="mobile-navigation"
		role="dialog"
		aria-modal="true"
		aria-label={t('Main navigation')}
		transition:fly={{ x: locale === 'ar' ? 24 : -24, duration: 200 }}
		class="fixed start-0 bottom-0 z-40 w-[calc(100%-1rem)] max-w-sm overflow-y-auto overscroll-contain rounded-e-2xl border-e border-slate-700/80 bg-slate-950/95 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-xl lg:hidden"
		style:top={`${headerHeight}px`}
	>
		<p class="mb-3 px-3 text-xs font-semibold tracking-[0.16em] text-slate-500 uppercase">
			{t('Main navigation')}
		</p>

		<SidebarNav {pathname} variant="mobile" onNavigate={onClose} />

		<div class="mt-4 border-t border-white/7 pt-4">
			<p class="truncate px-3 text-sm text-slate-400">{userName}</p>
			<form method="POST" action="/sign-out?/signOut" use:enhance class="mt-3">
				<button
					type="submit"
					class="w-full cursor-pointer rounded-lg border border-slate-700 px-3 py-2.5 text-start text-sm text-slate-300 transition hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-300"
				>
					{t('Sign out')}
				</button>
			</form>
		</div>
	</div>
{/if}
