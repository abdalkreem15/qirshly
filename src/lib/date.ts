/**
 * Formats a Date as YYYY-MM-DD using its local calendar components.
 *
 * Using local components (rather than `toISOString`, which is UTC) keeps the
 * selected day in sync with the user's calendar near midnight.
 */
export const getLocalDateString = (date: Date = new Date()): string => {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
