import { describe, expect, it } from 'vitest';
import { sniffReceiptMime, sanitizeReceiptFileName, readReceiptUpload } from './receipts.js';

const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00]);
const gifBytes = new Uint8Array([...'GIF89a'].map((character) => character.charCodeAt(0)));
const webpBytes = new Uint8Array([
	...'RIFF'.split('').map((character) => character.charCodeAt(0)),
	0x00,
	0x00,
	0x00,
	0x00,
	...'WEBP'.split('').map((character) => character.charCodeAt(0))
]);

const makeFormData = (file: File): FormData => {
	const formData = new FormData();
	formData.set('receipt', file);
	return formData;
};

describe('sniffReceiptMime', () => {
	it('detects supported image formats from their signatures', () => {
		expect(sniffReceiptMime(pngBytes)).toBe('image/png');
		expect(sniffReceiptMime(jpegBytes)).toBe('image/jpeg');
		expect(sniffReceiptMime(gifBytes)).toBe('image/gif');
		expect(sniffReceiptMime(webpBytes)).toBe('image/webp');
	});

	it('rejects unknown or truncated payloads', () => {
		expect(sniffReceiptMime(new Uint8Array([...'not an image'].map((c) => c.charCodeAt(0))))).toBe(
			null
		);
		expect(sniffReceiptMime(new Uint8Array([0xff, 0xd8]))).toBe(null);
	});
});

describe('sanitizeReceiptFileName', () => {
	it('strips path segments and normalizes the extension', () => {
		expect(sanitizeReceiptFileName('../../etc/passwd.jpeg', 'image/png')).toBe('passwd.png');
	});

	it('replaces control characters and falls back for empty names', () => {
		expect(sanitizeReceiptFileName('bad\u0000name.jpg', 'image/jpeg')).toBe('badname.jpg');
		expect(sanitizeReceiptFileName('   ', 'image/webp')).toBe('receipt.webp');
	});

	it('truncates very long names', () => {
		const name = `${'a'.repeat(400)}.png`;
		expect(sanitizeReceiptFileName(name, 'image/png').length).toBeLessThanOrEqual(160);
	});
});

describe('readReceiptUpload', () => {
	it('returns null when no receipt is attached', async () => {
		await expect(readReceiptUpload(new FormData())).resolves.toEqual({ receipt: null });
	});

	it('stores verified image bytes as base64', async () => {
		const file = new File([pngBytes], 'scan.png', { type: 'image/png' });
		const result = await readReceiptUpload(makeFormData(file));

		expect(result.error).toBeUndefined();
		expect(result.receipt).toMatchObject({
			mimeType: 'image/png',
			fileName: 'scan.png',
			byteSize: pngBytes.byteLength
		});
		expect(Buffer.from(result.receipt?.data ?? '', 'base64')).toEqual(Buffer.from(pngBytes));
	});

	it('rejects files whose content does not match an allowed image type', async () => {
		const file = new File(['plain text'], 'scan.png', { type: 'image/png' });
		const result = await readReceiptUpload(makeFormData(file));

		expect(result.receipt).toBe(null);
		expect(result.error).toBe('Receipt must be a JPEG, PNG, WebP, or GIF image.');
	});

	it('rejects images over the size limit', async () => {
		const oversized = new Uint8Array(1024 * 1024 + 1);
		oversized.set(pngBytes);
		const file = new File([oversized], 'scan.png', { type: 'image/png' });
		const result = await readReceiptUpload(makeFormData(file));

		expect(result.receipt).toBe(null);
		expect(result.error).toBe('Receipt image is too large. Choose an image under 1 MB.');
	});
});
