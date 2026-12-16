import type { ContactCategory } from './contact.js';

export const CONTACT_ATTACHMENT_FIELD = 'attachment';
export const CONTACT_UPLOAD_TOKEN_FIELD = 'uploadToken';

export const CONTACT_ATTACHMENT_MIME_TYPES = [
	'image/jpeg',
	'image/png',
	'image/webp',
	'image/gif'
] as const;

export type ContactAttachmentMimeType = (typeof CONTACT_ATTACHMENT_MIME_TYPES)[number];

export const MAX_CONTACT_ATTACHMENT_BYTES = 5 * 1024 * 1024;
// Base64 encodes groups of three bytes. A chunk size divisible by three lets
// independently uploaded chunks concatenate into one valid base64 payload.
export const CONTACT_ATTACHMENT_CHUNK_BYTES = 768 * 1024;
export const MAX_CONTACT_ATTACHMENT_CHUNKS = Math.ceil(
	MAX_CONTACT_ATTACHMENT_BYTES / CONTACT_ATTACHMENT_CHUNK_BYTES
);
export const CONTACT_ATTACHMENT_ACCEPT = CONTACT_ATTACHMENT_MIME_TYPES.join(',');
export const CONTACT_UPLOAD_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const CONTACT_ATTACHMENT_LABEL_KEYS: Record<ContactCategory, string> = {
	bug_report: 'Attach a screenshot of the problem (optional)',
	feature_request: 'Attach an example or reference image (optional)',
	general_inquiry: 'Attach an image (optional)'
};

export const CONTACT_ATTACHMENT_DEFAULT_LABEL_KEY = 'Attach an image (optional)';

export const getContactAttachmentLabelKey = (category: ContactCategory | ''): string =>
	category ? CONTACT_ATTACHMENT_LABEL_KEYS[category] : CONTACT_ATTACHMENT_DEFAULT_LABEL_KEY;

export const getContactAttachmentExtension = (mimeType: ContactAttachmentMimeType): string => {
	switch (mimeType) {
		case 'image/png':
			return 'png';
		case 'image/webp':
			return 'webp';
		case 'image/gif':
			return 'gif';
		default:
			return 'jpg';
	}
};

export const getContactUploadChunkCount = (byteSize: number): number =>
	Math.ceil(byteSize / CONTACT_ATTACHMENT_CHUNK_BYTES);

export const getContactUploadChunkBytes = (byteSize: number, index: number): number => {
	const start = index * CONTACT_ATTACHMENT_CHUNK_BYTES;
	return Math.min(CONTACT_ATTACHMENT_CHUNK_BYTES, byteSize - start);
};

export const normalizeContactAttachmentMime = (
	value: string | null | undefined
): ContactAttachmentMimeType | null => {
	const normalized = (value ?? '').trim().toLowerCase();
	if (normalized === 'image/jpg') return 'image/jpeg';
	return (CONTACT_ATTACHMENT_MIME_TYPES as readonly string[]).includes(normalized)
		? (normalized as ContactAttachmentMimeType)
		: null;
};
