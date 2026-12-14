/**
 * The app's target market is Egypt, so this is the fallback for accounts that
 * were created before per-user timezones existed or that submit an invalid one.
 */
export const DEFAULT_TIME_ZONE = 'Africa/Cairo';

/**
 * Formats a Date as YYYY-MM-DD using its local calendar components.
 *
 * Using local components (rather than `toISOString`, which is UTC) keeps the
 * selected day in sync with the user's calendar near midnight.
 */
export const getLocalDateString = (date: Date = new Date()): string => {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** Returns true for an IANA timezone the runtime can format dates with. */
export const isValidTimeZone = (value: string | null | undefined): value is string => {
	if (!value || value.length > 64) return false;

	try {
		new Intl.DateTimeFormat('en-US', { timeZone: value }).format();
		return true;
	} catch {
		return false;
	}
};

export const normalizeTimeZone = (value: string | null | undefined): string =>
	isValidTimeZone(value) ? value : DEFAULT_TIME_ZONE;

/**
 * Formats the current date in a specific timezone as YYYY-MM-DD. This is the
 * date the user sees, independent of where the server happens to run.
 */
export const getDateStringInTimeZone = (
	timeZone: string = DEFAULT_TIME_ZONE,
	date: Date = new Date()
): string => {
	const parts = new Intl.DateTimeFormat('en-CA', {
		timeZone: normalizeTimeZone(timeZone),
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(date);

	const part = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((item) => item.type === type)?.value ?? '';

	return `${part('year')}-${part('month')}-${part('day')}`;
};
