import { MAX_RECEIPT_BYTES } from '#lib/receipts.js';

export const MAX_REQUEST_BODY_BYTES = 64 * 1024;
export const MAX_IMPORT_FILE_BYTES = 2 * 1024 * 1024;
// Transaction forms may carry a compressed receipt image in addition to the
// normal fields; multipart framing adds a little overhead.
export const MAX_TRANSACTION_REQUEST_BODY_BYTES =
	MAX_REQUEST_BODY_BYTES + MAX_RECEIPT_BYTES + 16 * 1024;
export const MAX_NAME_LENGTH = 32;
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 1024;
export const MAX_TRANSACTION_TITLE_LENGTH = 120;
export const MAX_CATEGORY_LENGTH = 50;
export const MAX_GOAL_NAME_LENGTH = 100;
export const MAX_BUDGET_CATEGORY_LENGTH = MAX_CATEGORY_LENGTH;
export const MAX_FINANCIAL_AMOUNT = 1_000_000_000;

// Per-user quotas bound storage growth and the cost of report/export queries.
export const MAX_TRANSACTIONS_PER_USER = 10_000;
export const MAX_SAVINGS_GOALS_PER_USER = 200;
export const MAX_BUDGETS_PER_USER = 200;
export const MAX_RECURRING_TRANSACTIONS_PER_USER = 200;
export const MAX_EXPORT_ROWS = 50_000;
export const MAX_IMPORT_ROWS = 5_000;
export const IMPORT_BATCH_SIZE = 250;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const isValidEmail = (email: string): boolean =>
	email.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(email);

export const getPasswordPolicyError = (password: string): string | null => {
	if (password.length < MIN_PASSWORD_LENGTH) {
		return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
	}
	if (password.length > MAX_PASSWORD_LENGTH) {
		return `Password must be at most ${MAX_PASSWORD_LENGTH} characters.`;
	}
	if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
		return 'Password must include at least one letter and one number.';
	}
	return null;
};

export const isValidUuid = (value: string): boolean =>
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export { getLocalDateString } from '#lib/date.js';

export const isValidDate = (value: string): boolean =>
	/^\d{4}-\d{2}-\d{2}$/.test(value) &&
	!Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
	new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

export async function readFormData(
	request: Request,
	maxBytes: number = MAX_REQUEST_BODY_BYTES
): Promise<FormData | null> {
	const contentLength = Number(request.headers.get('content-length'));
	if (Number.isFinite(contentLength) && contentLength > maxBytes) return null;

	const reader = request.body?.getReader();
	if (!reader) return new FormData();

	const chunks: Uint8Array[] = [];
	let totalBytes = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;

		totalBytes += value.byteLength;
		if (totalBytes > maxBytes) {
			await reader.cancel();
			return null;
		}

		chunks.push(value);
	}

	const body = new Uint8Array(totalBytes);
	let offset = 0;
	for (const chunk of chunks) {
		body.set(chunk, offset);
		offset += chunk.byteLength;
	}

	try {
		return await new Request(request.url, {
			method: request.method,
			headers: request.headers,
			body
		}).formData();
	} catch {
		// Malformed or non-form bodies must produce a validation failure, not a 500.
		return new FormData();
	}
}
