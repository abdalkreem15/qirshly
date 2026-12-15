export const SIDEBAR_COOKIE_NAME = 'qirshly_sidebar';

export type NavIconName = 'dashboard' | 'reports' | 'recurring' | 'contact' | 'profile';
export type NavSection = 'main' | 'account';
export type NavVariant = 'desktop' | 'mobile';
export type NavHref = '/' | '/reports' | '/recurring' | '/contact' | '/profile';

export interface NavItem {
	href: NavHref;
	label: string;
	icon: NavIconName;
	section: NavSection;
	exact?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
	{ href: '/', label: 'Dashboard', icon: 'dashboard', section: 'main', exact: true },
	{ href: '/reports', label: 'Reports', icon: 'reports', section: 'main' },
	{ href: '/recurring', label: 'Recurring', icon: 'recurring', section: 'main' },
	{ href: '/contact', label: 'Contact Developer', icon: 'contact', section: 'main' },
	{ href: '/profile', label: 'Profile', icon: 'profile', section: 'account' }
];

export const isNavItemActive = (item: NavItem, pathname: string): boolean =>
	item.exact
		? pathname === item.href
		: pathname === item.href || pathname.startsWith(`${item.href}/`);
