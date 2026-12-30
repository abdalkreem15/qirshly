<script lang="ts">
	import { enhance } from '$app/forms';
	import { getLocalization } from '#lib/i18n.js';
	import AppIcon from './AppIcon.svelte';
	import SidebarNav from './SidebarNav.svelte';
	import ThemeControl from './ThemeControl.svelte';

	interface Props {
		open: boolean;
		pathname: string;
		userName: string;
		onClose: () => void;
	}

	let { open, pathname, userName, onClose }: Props = $props();

	const localization = getLocalization();
	const { t } = localization;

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
	<div class="fixed inset-0 z-[80] lg:hidden">
		<button
			type="button"
			tabindex="-1"
			aria-label={t('Close navigation menu')}
			class="absolute inset-0 h-full w-full cursor-default bg-[rgb(9_11_18/0.58)]"
			onclick={onClose}
		></button>

		<div
			bind:this={panel}
			id="mobile-navigation"
			role="dialog"
			aria-modal="true"
			aria-labelledby="mobile-navigation-title"
			class="absolute inset-y-0 end-0 flex h-dvh w-full max-w-[22rem] flex-col overflow-hidden border-s border-[var(--line-strong)] bg-[var(--surface)] shadow-[var(--shadow-float)]"
		>
			<div
				class="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--line)] px-4 pt-[calc(0.9rem+env(safe-area-inset-top))] pb-3.5"
			>
				<div class="min-w-0">
					<p id="mobile-navigation-title" class="kicker">{t('Main navigation')}</p>
					<p class="mt-0.5 truncate text-sm font-medium text-[var(--ink)]">{userName}</p>
				</div>
				<button
					type="button"
					class="btn-icon"
					aria-label={t('Close navigation menu')}
					onclick={onClose}
				>
					<AppIcon name="x" class="h-5 w-5" />
				</button>
			</div>

			<div
				class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
			>
				<SidebarNav {pathname} variant="mobile" onNavigate={onClose} />

				<div class="mt-4 border-t border-[var(--line)] pt-4">
					<p class="mb-2 text-xs font-medium text-[var(--muted)]">{t('Appearance')}</p>
					<ThemeControl showLabels />
				</div>

				<form method="POST" action="/sign-out?/signOut" {@attach enhance()} class="mt-4">
					<button type="submit" class="btn btn-signout w-full justify-start">
						<AppIcon name="sign-out" class="h-[18px] w-[18px]" />
						{t('Sign out')}
					</button>
				</form>
			</div>
		</div>
	</div>
{/if}
