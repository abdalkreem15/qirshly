import { describe, expect, it } from 'vitest';
import {
	CONTACT_ATTACHMENT_CHUNK_BYTES,
	CONTACT_ATTACHMENT_LABEL_KEYS,
	CONTACT_ATTACHMENT_MIME_TYPES,
	MAX_CONTACT_ATTACHMENT_BYTES,
	MAX_CONTACT_ATTACHMENT_CHUNKS,
	getContactAttachmentExtension,
	getContactAttachmentLabelKey,
	getContactUploadChunkBytes,
	getContactUploadChunkCount,
	normalizeContactAttachmentMime
} from './contact-attachment.js';

describe('contact attachment helpers', () => {
	it('maps each category to its required dynamic label', () => {
		expect(getContactAttachmentLabelKey('bug_report')).toBe(
			'Attach a screenshot of the problem (optional)'
		);
		expect(getContactAttachmentLabelKey('feature_request')).toBe(
			'Attach an example or reference image (optional)'
		);
		expect(getContactAttachmentLabelKey('general_inquiry')).toBe('Attach an image (optional)');
		expect(getContactAttachmentLabelKey('')).toBe('Attach an image (optional)');
		expect(Object.values(CONTACT_ATTACHMENT_LABEL_KEYS)).toEqual([
			'Attach a screenshot of the problem (optional)',
			'Attach an example or reference image (optional)',
			'Attach an image (optional)'
		]);
	});

	it('normalizes supported MIME aliases and rejects everything else', () => {
		expect(normalizeContactAttachmentMime(' image/png ')).toBe('image/png');
		expect(normalizeContactAttachmentMime('IMAGE/JPEG')).toBe('image/jpeg');
		expect(normalizeContactAttachmentMime('image/jpg')).toBe('image/jpeg');
		for (const rejected of [
			'image/svg+xml',
			'application/pdf',
			'text/plain',
			'application/octet-stream',
			'',
			null,
			undefined
		]) {
			expect(normalizeContactAttachmentMime(rejected)).toBe(null);
		}
	});

	it('generates server-side extensions from the detected MIME type only', () => {
		expect(CONTACT_ATTACHMENT_MIME_TYPES.map(getContactAttachmentExtension)).toEqual([
			'jpg',
			'png',
			'webp',
			'gif'
		]);
	});

	it('calculates up to seven chunks and per-chunk byte lengths', () => {
		expect(getContactUploadChunkCount(1)).toBe(1);
		expect(getContactUploadChunkCount(CONTACT_ATTACHMENT_CHUNK_BYTES)).toBe(1);
		expect(getContactUploadChunkCount(CONTACT_ATTACHMENT_CHUNK_BYTES + 1)).toBe(2);
		expect(getContactUploadChunkCount(MAX_CONTACT_ATTACHMENT_BYTES)).toBe(
			MAX_CONTACT_ATTACHMENT_CHUNKS
		);
		expect(MAX_CONTACT_ATTACHMENT_CHUNKS).toBe(7);
		expect(getContactUploadChunkBytes(MAX_CONTACT_ATTACHMENT_BYTES, 0)).toBe(
			CONTACT_ATTACHMENT_CHUNK_BYTES
		);
		expect(getContactUploadChunkBytes(MAX_CONTACT_ATTACHMENT_BYTES, 6)).toBe(
			MAX_CONTACT_ATTACHMENT_BYTES - CONTACT_ATTACHMENT_CHUNK_BYTES * 6
		);
	});
});
