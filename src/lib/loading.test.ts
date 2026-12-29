import { describe, expect, it } from 'vitest';
import { getSkeletonVariant } from './loading.js';

describe('getSkeletonVariant', () => {
	it('maps each main route to its matching skeleton', () => {
		expect(getSkeletonVariant('/')).toBe('dashboard');
		expect(getSkeletonVariant('/reports')).toBe('reports');
		expect(getSkeletonVariant('/recurring')).toBe('recurring');
		expect(getSkeletonVariant('/profile')).toBe('profile');
		expect(getSkeletonVariant('/import')).toBe('import');
		expect(getSkeletonVariant('/contact')).toBe('contact');
		expect(getSkeletonVariant('/sign-in')).toBe('sign-in');
		expect(getSkeletonVariant('/sign-up')).toBe('sign-up');
	});

	it('handles trailing slashes and falls back for unknown routes', () => {
		expect(getSkeletonVariant('/reports/')).toBe('reports');
		expect(getSkeletonVariant('/sign-up//')).toBe('sign-up');
		expect(getSkeletonVariant('/unknown')).toBe('generic');
		expect(getSkeletonVariant('/reports/export.csv')).toBe('generic');
	});
});
