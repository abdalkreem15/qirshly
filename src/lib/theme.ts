export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'qirshly-theme';
export const THEME_EVENT = 'qirshly:theme';

const hasDocument = () => typeof window !== 'undefined' && typeof document !== 'undefined';

const isThemePreference = (value: unknown): value is ThemePreference =>
	value === 'light' || value === 'dark' || value === 'system';

export const getThemePreference = (): ThemePreference => {
	if (!hasDocument()) return 'system';

	try {
		const stored = localStorage.getItem(THEME_STORAGE_KEY);
		return isThemePreference(stored) ? stored : 'system';
	} catch {
		return 'system';
	}
};

export const resolveTheme = (preference: ThemePreference): ResolvedTheme => {
	if (preference !== 'system') return preference;
	if (!hasDocument()) return 'light';
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
};

export const applyThemePreference = (
	preference: ThemePreference,
	options: { persist?: boolean; announce?: boolean } = {}
) => {
	if (!hasDocument()) return;

	const resolved = resolveTheme(preference);
	document.documentElement.dataset.theme = resolved;
	document.documentElement.style.colorScheme = resolved;
	document
		.querySelector('meta[name="theme-color"]')
		?.setAttribute('content', resolved === 'dark' ? '#11131a' : '#f3efe6');

	if (options.persist !== false) {
		try {
			localStorage.setItem(THEME_STORAGE_KEY, preference);
		} catch {
			// Storage can be unavailable in private or hardened browser contexts.
		}
	}

	if (options.announce !== false) {
		window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: preference }));
	}
};
