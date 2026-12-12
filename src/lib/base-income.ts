export const BASE_INCOME_TITLE = 'Base income';
export const BASE_INCOME_CATEGORY = 'Income';

/**
 * Returns the date the base income should be posted for a month. Days beyond
 * the end of the month clamp to the last day (for example, day 31 in February
 * becomes the 28th or 29th).
 */
export const getBaseIncomePostDate = (month: string, day: number): string => {
	const [year, monthNumber] = month.split('-').map(Number);
	const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
	const clampedDay = Math.min(Math.max(day, 1), lastDay);
	return `${month}-${String(clampedDay).padStart(2, '0')}`;
};

/**
 * True once the month's payday has arrived. Posting is due-based rather than
 * an exact-day match so a missed scheduled run is caught up on the next visit
 * or job run, still dated on the payday.
 */
export const isBaseIncomeDue = (month: string, day: number, today: string): boolean =>
	getBaseIncomePostDate(month, day) <= today;
