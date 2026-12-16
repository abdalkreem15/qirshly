import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CONTACT_ATTACHMENT_CHUNK_BYTES,
	MAX_CONTACT_ATTACHMENT_BYTES
} from '#lib/contact-attachment.js';

const mocks = vi.hoisted(() => ({
	startContactUpload: vi.fn(),
	storeContactUploadChunk: vi.fn()
}));

vi.mock('#lib/server/contact-upload.js', () => ({
	startContactUpload: mocks.startContactUpload,
	storeContactUploadChunk: mocks.storeContactUploadChunk
}));

import { POST, PUT } from './+server.js';

const origin = 'https://qirshly.test';
const endpoint = `${origin}/api/contact-upload`;
const token = 'a'.repeat(43);

const postEvent = (request: Request) =>
	({
		request,
		url: new URL(endpoint),
		getClientAddress: () => '203.0.113.10'
	}) as unknown as Parameters<typeof POST>[0];

const putEvent = (request: Request) =>
	({
		request,
		url: new URL(endpoint),
		getClientAddress: () => '203.0.113.10'
	}) as unknown as Parameters<typeof PUT>[0];

const makePost = (body: string, headers: Record<string, string> = {}): Request =>
	new Request(endpoint, {
		method: 'POST',
		headers: {
			origin,
			'content-type': 'application/json',
			...headers
		},
		body
	});

const makePut = (body: BodyInit | null, headers: Record<string, string> = {}): Request =>
	new Request(endpoint, {
		method: 'PUT',
		headers: {
			origin,
			'content-type': 'application/octet-stream',
			'x-contact-upload-token': token,
			'x-contact-chunk-index': '0',
			...headers
		},
		body
	});

describe('contact upload start endpoint', () => {
	beforeEach(() => {
		mocks.startContactUpload.mockReset();
		mocks.storeContactUploadChunk.mockReset();
	});

	it('rejects missing and cross-origin requests before touching storage', async () => {
		for (const headers of [
			{ origin: '' },
			{ origin: 'https://evil.example' },
			{ 'sec-fetch-site': 'cross-site' },
			{ 'sec-fetch-site': 'same-site' }
		] as Array<Record<string, string>>) {
			const request = makePost(JSON.stringify({ size: 1 }), headers);
			if (!headers.origin) request.headers.delete('origin');
			await expect(POST(postEvent(request))).rejects.toMatchObject({ status: 403 });
		}
		expect(mocks.startContactUpload).not.toHaveBeenCalled();
	});

	it('accepts same-origin fetch metadata', async () => {
		mocks.startContactUpload.mockResolvedValue({
			ok: true,
			token,
			chunkSize: CONTACT_ATTACHMENT_CHUNK_BYTES,
			chunkCount: 1
		});
		const response = await POST(
			postEvent(makePost(JSON.stringify({ size: 100 }), { 'sec-fetch-site': 'same-origin' }))
		);
		expect(response.status).toBe(200);
	});

	it('rejects malformed, oversized, and invalid start bodies without consuming allowance', async () => {
		for (const [body, expectedStatus] of [
			['not-json', 400],
			['null', 400],
			['[]', 400],
			[JSON.stringify({ size: 0 }), 400],
			[JSON.stringify({ size: -1 }), 400],
			[JSON.stringify({ size: 1.5 }), 400],
			[JSON.stringify({ size: MAX_CONTACT_ATTACHMENT_BYTES + 1 }), 400],
			[`${' '.repeat(2048)}`, 413]
		] as const) {
			const response = await POST(postEvent(makePost(body)));
			expect(response.status).toBe(expectedStatus);
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect(mocks.startContactUpload).not.toHaveBeenCalled();

		const wrongType = await POST(
			postEvent(
				makePost(JSON.stringify({ size: 10 }), {
					'content-type': 'text/plain'
				})
			)
		);
		expect(wrongType.status).toBe(400);
		expect(mocks.startContactUpload).not.toHaveBeenCalled();
		expect((await wrongType.json()) as { error: string }).toEqual({ error: 'invalid_request' });
	});

	it('rejects unsupported declared MIME types before creating a session', async () => {
		for (const mimeType of ['image/svg+xml', 'text/plain']) {
			const response = await POST(postEvent(makePost(JSON.stringify({ size: 10, mimeType }))));
			expect(response.status).toBe(400);
			expect((await response.json()) as { error: string }).toEqual({
				error: 'unsupported_mime'
			});
		}
		const nonString = await POST(postEvent(makePost(JSON.stringify({ size: 10, mimeType: 123 }))));
		expect(nonString.status).toBe(400);
		expect((await nonString.json()) as { error: string }).toEqual({
			error: 'invalid_request'
		});
		expect(mocks.startContactUpload).not.toHaveBeenCalled();
	});

	it('normalizes the declared MIME type and returns token metadata', async () => {
		mocks.startContactUpload.mockResolvedValue({
			ok: true,
			token,
			chunkSize: CONTACT_ATTACHMENT_CHUNK_BYTES,
			chunkCount: 2
		});

		const response = await POST(
			postEvent(makePost(JSON.stringify({ size: 1000, mimeType: 'image/jpg' })))
		);
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(mocks.startContactUpload).toHaveBeenCalledWith(1000, '203.0.113.10', 'image/jpeg');
		expect((await response.json()) as unknown).toEqual({
			token,
			chunkSize: CONTACT_ATTACHMENT_CHUNK_BYTES,
			chunkCount: 2
		});

		for (const mimeType of [undefined, null, '']) {
			mocks.startContactUpload.mockResolvedValue({
				ok: true,
				token,
				chunkSize: CONTACT_ATTACHMENT_CHUNK_BYTES,
				chunkCount: 1
			});
			await POST(postEvent(makePost(JSON.stringify({ size: 100, mimeType }))));
			expect(mocks.startContactUpload).toHaveBeenLastCalledWith(100, '203.0.113.10', null);
		}
	});

	it('returns a retryable rate-limit response', async () => {
		mocks.startContactUpload.mockResolvedValue({
			ok: false,
			reason: 'rate_limited',
			retryAfterSeconds: 42
		});
		const response = await POST(postEvent(makePost(JSON.stringify({ size: 100 }))));
		expect(response.status).toBe(429);
		expect(response.headers.get('retry-after')).toBe('42');
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect((await response.json()) as unknown).toEqual({
			error: 'rate_limited',
			retryAfterSeconds: 42
		});
	});
});

describe('contact upload chunk endpoint', () => {
	beforeEach(() => {
		mocks.startContactUpload.mockReset();
		mocks.storeContactUploadChunk.mockReset();
	});

	it('requires same-origin requests, custom headers, and allowed indices', async () => {
		await expect(
			PUT(putEvent(makePut(new Uint8Array([1]), { origin: 'https://evil.example' })))
		).rejects.toMatchObject({ status: 403 });
		await expect(
			PUT(putEvent(makePut(new Uint8Array([1]), { 'content-type': 'application/json' })))
		).resolves.toMatchObject({ status: 400 });
		await expect(
			PUT(putEvent(makePut(new Uint8Array([1]), { 'x-contact-upload-token': 'bad' })))
		).resolves.toMatchObject({ status: 404 });
		for (const index of ['-1', '7', 'abc', '']) {
			await expect(
				PUT(putEvent(makePut(new Uint8Array([1]), { 'x-contact-chunk-index': index })))
			).resolves.toMatchObject({ status: 400 });
		}
		expect(mocks.storeContactUploadChunk).not.toHaveBeenCalled();
	});

	it('rejects empty and oversized chunk bodies', async () => {
		for (const body of [new Uint8Array(), new Uint8Array(CONTACT_ATTACHMENT_CHUNK_BYTES + 1)]) {
			const response = await PUT(putEvent(makePut(body)));
			expect(response.status).toBe(413);
			expect(response.headers.get('cache-control')).toBe('no-store');
		}
		expect(mocks.storeContactUploadChunk).not.toHaveBeenCalled();
	});

	it('stores raw chunk bytes and returns the sealed state', async () => {
		mocks.storeContactUploadChunk.mockResolvedValue({ ok: true, sealed: true });
		const bytes = new Uint8Array([1, 2, 3]);
		const response = await PUT(putEvent(makePut(bytes, { 'x-contact-chunk-index': '0' })));
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(mocks.storeContactUploadChunk).toHaveBeenCalledWith(token, 0, bytes);
		expect((await response.json()) as unknown).toEqual({ sealed: true });

		mocks.storeContactUploadChunk.mockResolvedValueOnce({ ok: true, sealed: false });
		const middle = await PUT(putEvent(makePut(bytes)));
		expect((await middle.json()) as unknown).toEqual({ sealed: false });
	});

	it('maps invalid, expired, duplicate, and out-of-order chunks to safe responses', async () => {
		for (const [reason, status] of [
			['invalid_token', 404],
			['expired', 410],
			['invalid_chunk', 400],
			['out_of_order', 409],
			['conflict', 409]
		] as const) {
			mocks.storeContactUploadChunk.mockResolvedValueOnce({ ok: false, reason });
			const response = await PUT(putEvent(makePut(new Uint8Array([1]))));
			expect(response.status).toBe(status);
			expect((await response.json()) as unknown).toEqual({ error: reason });
		}
	});
});
