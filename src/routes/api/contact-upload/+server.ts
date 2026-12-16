import {
	CONTACT_ATTACHMENT_CHUNK_BYTES,
	CONTACT_UPLOAD_TOKEN_PATTERN,
	MAX_CONTACT_ATTACHMENT_BYTES,
	MAX_CONTACT_ATTACHMENT_CHUNKS,
	normalizeContactAttachmentMime,
	type ContactAttachmentMimeType
} from '#lib/contact-attachment.js';
import { startContactUpload, storeContactUploadChunk } from '#lib/server/contact-upload.js';
import { error, json, type RequestHandler } from '@sveltejs/kit';

const MAX_START_BODY_BYTES = 1024;

const noStoreHeaders = { 'Cache-Control': 'no-store' };

const requireSameOrigin = (request: Request, url: URL): void => {
	const origin = request.headers.get('origin');
	if (!origin || origin !== url.origin) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(403, 'Forbidden');
	}
	const fetchSite = request.headers.get('sec-fetch-site');
	if (fetchSite && fetchSite !== 'same-origin') {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(403, 'Forbidden');
	}
};

const readLimitedBytes = async (request: Request, maxBytes: number): Promise<Uint8Array | null> => {
	const contentLength = Number(request.headers.get('content-length'));
	if (Number.isFinite(contentLength) && contentLength > maxBytes) return null;

	const reader = request.body?.getReader();
	if (!reader) return new Uint8Array();
	const chunks: Uint8Array[] = [];
	let total = 0;
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > maxBytes) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return bytes;
};

export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
	requireSameOrigin(request, url);

	const contentType = request.headers.get('content-type') ?? '';
	if (!contentType.toLowerCase().startsWith('application/json')) {
		return json({ error: 'invalid_request' }, { status: 400, headers: noStoreHeaders });
	}

	const bodyBytes = await readLimitedBytes(request, MAX_START_BODY_BYTES);
	if (!bodyBytes) {
		return json({ error: 'invalid_request' }, { status: 413, headers: noStoreHeaders });
	}

	let expectedSize: unknown;
	let rawMimeType: unknown;
	try {
		const parsed = JSON.parse(new TextDecoder().decode(bodyBytes)) as {
			size?: unknown;
			mimeType?: unknown;
		} | null;
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return json({ error: 'invalid_request' }, { status: 400, headers: noStoreHeaders });
		}
		expectedSize = parsed.size;
		rawMimeType = parsed.mimeType;
	} catch {
		return json({ error: 'invalid_request' }, { status: 400, headers: noStoreHeaders });
	}

	if (
		typeof expectedSize !== 'number' ||
		!Number.isInteger(expectedSize) ||
		expectedSize < 1 ||
		expectedSize > MAX_CONTACT_ATTACHMENT_BYTES
	) {
		return json({ error: 'invalid_request' }, { status: 400, headers: noStoreHeaders });
	}

	let declaredMime: ContactAttachmentMimeType | null = null;
	if (rawMimeType !== undefined && rawMimeType !== null && rawMimeType !== '') {
		if (typeof rawMimeType !== 'string') {
			return json({ error: 'invalid_request' }, { status: 400, headers: noStoreHeaders });
		}
		declaredMime = normalizeContactAttachmentMime(rawMimeType);
		if (!declaredMime) {
			return json({ error: 'unsupported_mime' }, { status: 400, headers: noStoreHeaders });
		}
	}

	const start = await startContactUpload(expectedSize, getClientAddress(), declaredMime);
	if (!start.ok) {
		return json(
			{ error: 'rate_limited', retryAfterSeconds: start.retryAfterSeconds },
			{
				status: 429,
				headers: {
					...noStoreHeaders,
					'Retry-After': String(start.retryAfterSeconds)
				}
			}
		);
	}

	return json(
		{ token: start.token, chunkSize: start.chunkSize, chunkCount: start.chunkCount },
		{ headers: noStoreHeaders }
	);
};

export const PUT: RequestHandler = async ({ request, url }) => {
	requireSameOrigin(request, url);

	const contentType = request.headers.get('content-type') ?? '';
	if (!contentType.toLowerCase().startsWith('application/octet-stream')) {
		return json({ error: 'invalid_chunk' }, { status: 400, headers: noStoreHeaders });
	}

	const token = request.headers.get('x-contact-upload-token') ?? '';
	if (!CONTACT_UPLOAD_TOKEN_PATTERN.test(token)) {
		return json({ error: 'invalid_token' }, { status: 404, headers: noStoreHeaders });
	}

	const indexHeader = request.headers.get('x-contact-chunk-index') ?? '';
	if (!/^\d+$/.test(indexHeader)) {
		return json({ error: 'invalid_chunk' }, { status: 400, headers: noStoreHeaders });
	}
	const index = Number(indexHeader);
	if (index < 0 || index >= MAX_CONTACT_ATTACHMENT_CHUNKS) {
		return json({ error: 'invalid_chunk' }, { status: 400, headers: noStoreHeaders });
	}

	const bytes = await readLimitedBytes(request, CONTACT_ATTACHMENT_CHUNK_BYTES);
	if (!bytes || bytes.byteLength === 0) {
		return json({ error: 'invalid_chunk' }, { status: 413, headers: noStoreHeaders });
	}

	const stored = await storeContactUploadChunk(token, index, bytes);
	if (stored.ok) {
		return json({ sealed: stored.sealed }, { headers: noStoreHeaders });
	}

	if (stored.reason === 'invalid_token') {
		return json({ error: stored.reason }, { status: 404, headers: noStoreHeaders });
	}
	if (stored.reason === 'expired') {
		return json({ error: stored.reason }, { status: 410, headers: noStoreHeaders });
	}
	if (stored.reason === 'conflict' || stored.reason === 'out_of_order') {
		return json({ error: stored.reason }, { status: 409, headers: noStoreHeaders });
	}
	return json({ error: stored.reason }, { status: 400, headers: noStoreHeaders });
};
