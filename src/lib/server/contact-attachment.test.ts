import { describe, expect, it } from 'vitest';
import { MAX_CONTACT_ATTACHMENT_BYTES } from '#lib/contact-attachment.js';
import {
	validateContactAttachmentBase64,
	validateContactAttachmentFile
} from './contact-attachment.js';
import { sniffContactAttachmentMime, validateContactAttachmentBytes } from './image-content.js';
import { IMAGE_FIXTURES } from './test-image-fixtures.js';

const asFile = (bytes: Uint8Array, name: string, type: string): File =>
	new File(
		[bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer],
		name,
		{ type }
	);

describe('contact image content validation', () => {
	it('detects each supported format from its structure', () => {
		for (const [mimeType, fixture] of Object.entries(IMAGE_FIXTURES)) {
			expect(sniffContactAttachmentMime(fixture.bytes)).toBe(mimeType);
			expect(validateContactAttachmentBytes(fixture.bytes, mimeType)).toBe(mimeType);
			// An empty browser MIME type is detected from content.
			expect(validateContactAttachmentBytes(fixture.bytes, '')).toBe(mimeType);
		}
	});

	it('rejects spoofed MIME types and unsupported file formats', () => {
		const png = IMAGE_FIXTURES['image/png'].bytes;
		for (const declared of [
			'image/jpeg',
			'image/gif',
			'image/webp',
			'image/svg+xml',
			'text/html'
		]) {
			expect(validateContactAttachmentBytes(png, declared)).toBe(null);
		}

		const svg = new TextEncoder().encode(
			'<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'
		);
		expect(sniffContactAttachmentMime(svg)).toBe(null);
		expect(sniffContactAttachmentMime(new TextEncoder().encode('MZ\u0090\u0000executable'))).toBe(
			null
		);
		expect(
			sniffContactAttachmentMime(new TextEncoder().encode('GIF89a<script>alert(1)</script>'))
		).toBe(null);
	});

	it('rejects truncated, trailing-garbage, and corrupted images', () => {
		for (const fixture of Object.values(IMAGE_FIXTURES)) {
			expect(sniffContactAttachmentMime(fixture.bytes.slice(0, -1))).toBe(null);
			expect(sniffContactAttachmentMime(new Uint8Array([...fixture.bytes, 0x00]))).toBe(null);
		}

		const corruptedPng = IMAGE_FIXTURES['image/png'].bytes.slice();
		corruptedPng[corruptedPng.length - 20] ^= 0xff;
		expect(sniffContactAttachmentMime(corruptedPng)).toBe(null);
	});

	it('validates file size, emptiness, MIME consistency, and returns base64 bytes', async () => {
		for (const [mimeType, fixture] of Object.entries(IMAGE_FIXTURES)) {
			const result = await validateContactAttachmentFile(
				asFile(fixture.bytes, fixture.name, mimeType)
			);
			expect(result.ok).toBe(true);
			if (!result.ok) continue;
			expect(result.attachment.mimeType).toBe(mimeType);
			expect(result.attachment.byteSize).toBe(fixture.bytes.byteLength);
			expect(Buffer.from(result.attachment.data, 'base64')).toEqual(Buffer.from(fixture.bytes));

			const base64Result = validateContactAttachmentBase64(result.attachment.data, mimeType);
			expect(base64Result.ok).toBe(true);
		}

		await expect(
			validateContactAttachmentFile(asFile(new Uint8Array(), 'empty.png', 'image/png'))
		).resolves.toEqual({ ok: false, errorCode: 'contact.errors.attachmentEmpty' });

		await expect(
			validateContactAttachmentFile(
				asFile(new Uint8Array(MAX_CONTACT_ATTACHMENT_BYTES + 1), 'huge.png', 'image/png')
			)
		).resolves.toEqual({ ok: false, errorCode: 'contact.errors.attachmentTooLarge' });

		await expect(
			validateContactAttachmentFile(
				asFile(IMAGE_FIXTURES['image/png'].bytes, 'scan.png', 'image/jpeg')
			)
		).resolves.toEqual({ ok: false, errorCode: 'contact.errors.attachmentUnsupported' });

		await expect(
			validateContactAttachmentFile(
				asFile(new TextEncoder().encode('<svg></svg>'), 'scan.svg', 'image/svg+xml')
			)
		).resolves.toEqual({ ok: false, errorCode: 'contact.errors.attachmentUnsupported' });

		// Missing optional browser MIME is accepted when the bytes are valid.
		expect(
			(await validateContactAttachmentFile(asFile(IMAGE_FIXTURES['image/png'].bytes, 'scan', '')))
				.ok
		).toBe(true);
	});

	it('rejects malformed, empty, mismatched, and oversized base64 payloads', () => {
		expect(validateContactAttachmentBase64('')).toEqual({
			ok: false,
			errorCode: 'contact.errors.attachmentEmpty'
		});
		expect(validateContactAttachmentBase64('not base64!')).toEqual({
			ok: false,
			errorCode: 'contact.errors.attachmentUnsupported'
		});
		const encoded = Buffer.from(IMAGE_FIXTURES['image/png'].bytes).toString('base64');
		expect(validateContactAttachmentBase64(encoded, 'image/jpeg')).toEqual({
			ok: false,
			errorCode: 'contact.errors.attachmentUnsupported'
		});

		const huge = Buffer.alloc(MAX_CONTACT_ATTACHMENT_BYTES + 1).toString('base64');
		expect(validateContactAttachmentBase64(huge)).toEqual({
			ok: false,
			errorCode: 'contact.errors.attachmentTooLarge'
		});
	});
});
