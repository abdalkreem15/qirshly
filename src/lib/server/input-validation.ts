export const MAX_REQUEST_BODY_BYTES = 64 * 1024;
export const MAX_NAME_LENGTH = 32;
export const MAX_EMAIL_LENGTH = 254;
export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 1024;
export const MAX_TRANSACTION_TITLE_LENGTH = 120;
export const MAX_CATEGORY_LENGTH = 50;
export const MAX_GOAL_NAME_LENGTH = 100;
export const MAX_BUDGET_CATEGORY_LENGTH = MAX_CATEGORY_LENGTH;
export const MAX_FINANCIAL_AMOUNT = 1_000_000_000;

export const isValidUuid = (value: string): boolean =>
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

export const getLocalDateString = (date: Date = new Date()): string => {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

export const isValidDate = (value: string): boolean =>
	/^\d{4}-\d{2}-\d{2}$/.test(value) &&
	!Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
	new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

export async function readFormData(request: Request): Promise<FormData | null> {
	const contentLength = Number(request.headers.get('content-length'));
	if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BODY_BYTES) return null;

	const reader = request.body?.getReader();
	if (!reader) return new FormData();

	const chunks: Uint8Array[] = [];
	let totalBytes = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;

		totalBytes += value.byteLength;
		if (totalBytes > MAX_REQUEST_BODY_BYTES) {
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

	return new Request(request.url, {
		method: request.method,
		headers: request.headers,
		body
	}).formData();
}
