export const DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS = 7;
export const MAX_CONTACT_MESSAGE_RETENTION_DAYS = 365;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Resolves the configured contact-message retention window. Missing or invalid
 * values fall back to one week so a typo can never delete messages immediately
 * or keep them forever.
 */
export const normalizeContactMessageRetentionDays = (
	value: string | number | undefined
): number => {
	if (typeof value === 'number') {
		return Number.isInteger(value) && value >= 1 && value <= MAX_CONTACT_MESSAGE_RETENTION_DAYS
			? value
			: DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS;
	}

	const trimmed = (value ?? '').trim();
	if (!/^\d+$/.test(trimmed)) return DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS;

	const days = Number(trimmed);
	return days >= 1 && days <= MAX_CONTACT_MESSAGE_RETENTION_DAYS
		? days
		: DEFAULT_CONTACT_MESSAGE_RETENTION_DAYS;
};

export const getContactMessageRetentionCutoff = (
	retentionDays: number,
	now: number = Date.now()
): Date =>
	new Date(now - normalizeContactMessageRetentionDays(retentionDays) * MILLISECONDS_PER_DAY);
