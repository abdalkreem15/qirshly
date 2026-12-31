<script lang="ts">
	import { onMount } from 'svelte';
	import { getLocalization } from '#lib/i18n.js';
	import {
		applyThemePreference,
		getThemePreference,
		THEME_EVENT,
		type ResolvedTheme,
		type ThemePreference
	} from '#lib/theme.js';
	import AppIcon from './AppIcon.svelte';

	let { showLabels = false, compact = false }: { showLabels?: boolean; compact?: boolean } =
		$props();
	const { t } = getLocalization();

	let preference = $state<ThemePreference>('system');
	let systemPrefersDark = $state(false);

	const options: { value: ThemePreference; label: string; icon: 'sun' | 'moon' | 'monitor' }[] = [
		{ value: 'light', label: 'Light', icon: 'sun' },
		{ value: 'dark', label: 'Dark', icon: 'moon' },
		{ value: 'system', label: 'System', icon: 'monitor' }
	];

	let activeTheme = $derived<ResolvedTheme>(
		preference === 'system' ? (systemPrefersDark ? 'dark' : 'light') : preference
	);
	let compactOption = $derived(activeTheme === 'dark' ? options[1] : options[0]);

	function choose(next: ThemePreference) {
		preference = next;
		applyThemePreference(next);
	}

	function cycleTheme() {
		choose(activeTheme === 'dark' ? 'light' : 'dark');
	}

	onMount(() => {
		preference = getThemePreference();

		const media = window.matchMedia('(prefers-color-scheme: dark)');
		systemPrefersDark = media.matches;

		function onThemeChange(event: Event) {
			const next = (event as CustomEvent<ThemePreference>).detail;
			if (next === 'light' || next === 'dark' || next === 'system') preference = next;
		}

		function onSystemChange(event: MediaQueryListEvent) {
			systemPrefersDark = event.matches;
			if (preference === 'system') applyThemePreference('system', { persist: false });
		}

		window.addEventListener(THEME_EVENT, onThemeChange);
		media.addEventListener('change', onSystemChange);

		return () => {
			window.removeEventListener(THEME_EVENT, onThemeChange);
			media.removeEventListener('change', onSystemChange);
		};
	});
</script>

{#if compact}
	<button
		type="button"
		class="btn-icon btn-icon-bordered"
		aria-label="{t('Appearance')}: {t(compactOption.label)}"
		title="{t('Appearance')}: {t(compactOption.label)}"
		onclick={cycleTheme}
	>
		<AppIcon name={compactOption.icon} class="h-[18px] w-[18px]" />
	</button>
{:else}
	<div
		class="theme-control {showLabels ? 'theme-control-labeled' : ''}"
		role="group"
		aria-label={t('Appearance')}
	>
		{#each options as option (option.value)}
			<button
				type="button"
				class="theme-option"
				aria-pressed={preference === option.value}
				aria-label={t(option.label)}
				title={showLabels ? undefined : t(option.label)}
				onclick={() => choose(option.value)}
			>
				<AppIcon name={option.icon} class="h-4 w-4" />
				{#if showLabels}
					<span>{t(option.label)}</span>
				{/if}
			</button>
		{/each}
	</div>
{/if}

<style>
	.theme-control {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 2px;
		border: 1px solid var(--line);
		border-radius: 10px;
		background: var(--inset);
		padding: 2px;
	}

	.theme-option {
		display: inline-flex;
		min-height: 34px;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		border: 0;
		border-radius: 8px;
		background: transparent;
		padding: 0.25rem 0.45rem;
		color: var(--muted);
		font-size: 0.75rem;
		font-weight: 500;
		cursor: pointer;
		transition:
			background-color 140ms ease,
			color 140ms ease,
			box-shadow 140ms ease;
	}

	.theme-option:hover {
		color: var(--ink);
	}

	.theme-option[aria-pressed='true'] {
		background: var(--raised);
		color: var(--ink);
		box-shadow: 0 1px 4px rgb(20 20 30 / 0.1);
	}

	.theme-control-labeled .theme-option {
		min-height: 40px;
		padding-inline: 0.65rem;
	}

	@media (pointer: coarse) {
		.theme-option {
			min-height: 44px;
		}
	}
</style>
