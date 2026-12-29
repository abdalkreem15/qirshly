export type SkeletonVariant =
	| 'dashboard'
	| 'reports'
	| 'recurring'
	| 'profile'
	| 'import'
	| 'contact'
	| 'sign-in'
	| 'sign-up'
	| 'generic';

export const SKELETON_DELAY_MS = 150;
export const SKELETON_MIN_DISPLAY_MS = 250;

export const getSkeletonVariant = (pathname: string): SkeletonVariant => {
	const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

	switch (normalized) {
		case '/':
			return 'dashboard';
		case '/reports':
			return 'reports';
		case '/recurring':
			return 'recurring';
		case '/profile':
			return 'profile';
		case '/import':
			return 'import';
		case '/contact':
			return 'contact';
		case '/sign-in':
			return 'sign-in';
		case '/sign-up':
			return 'sign-up';
		default:
			return 'generic';
	}
};
