import {
	MAX_RECEIPT_BYTES,
	MAX_RECEIPT_FILENAME_LENGTH,
	getReceiptExtension,
	type ReceiptMimeType
} from '#lib/receipts.js';

export interface ReceiptUpload {
	mimeType: ReceiptMimeType;
	fileName: string;
	byteSize: number;
	/** Base64-encoded image bytes. */
	data: string;
}

export interface ReceiptReadResult {
	receipt: ReceiptUpload | null;
	error?: string;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const startsWith = (bytes: Uint8Array, prefix: number[]): boolean =>
	prefix.every((value, index) => bytes[index] === value);

const startsWithAscii = (bytes: Uint8Array, text: string, offset = 0): boolean => {
	if (bytes.length < offset + text.length) return false;
	return [...text].every((character, index) => bytes[offset + index] === character.charCodeAt(0));
};

/** Detects the real image type from its signature instead of trusting the upload. */
export const sniffReceiptMime = (bytes: Uint8Array): ReceiptMimeType | null => {
	if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
		return 'image/jpeg';
	}
	if (bytes.length >= PNG_SIGNATURE.length && startsWith(bytes, PNG_SIGNATURE)) {
		return 'image/png';
	}
	if (bytes.length >= 6 && (startsWithAscii(bytes, 'GIF87a') || startsWithAscii(bytes, 'GIF89a'))) {
		return 'image/gif';
	}
	if (bytes.length >= 12 && startsWithAscii(bytes, 'RIFF') && startsWithAscii(bytes, 'WEBP', 8)) {
		return 'image/webp';
	}
	return null;
};

/** Removes path segments and control characters, then normalizes the extension. */
export const sanitizeReceiptFileName = (name: string, mimeType: ReceiptMimeType): string => {
	const base = name.split(/[/\\]/).pop() ?? '';
	const cleaned = [...base]
		.filter((character) => {
			const code = character.charCodeAt(0);
			return code >= 0x20 && code !== 0x7f && character !== '"';
		})
		.join('')
		.trim();
	const stem = cleaned.replace(/\.[^.]+$/, '').trim() || 'receipt';
	const extension = getReceiptExtension(mimeType);
	const maxStemLength = Math.max(1, MAX_RECEIPT_FILENAME_LENGTH - extension.length - 1);
	return `${stem.slice(0, maxStemLength)}.${extension}`;
};

const isFile = (value: FormDataEntryValue | null): value is File =>
	typeof File !== 'undefined' && value instanceof File;

export const readReceiptUpload = async (formData: FormData): Promise<ReceiptReadResult> => {
	const value = formData.get('receipt');
	if (!isFile(value) || (value.size === 0 && value.name === '')) {
		return { receipt: null };
	}

	if (value.size > MAX_RECEIPT_BYTES) {
		return {
			receipt: null,
			error: 'Receipt image is too large. Choose an image under 1 MB.'
		};
	}

	const bytes = new Uint8Array(await value.arrayBuffer());
	const mimeType = sniffReceiptMime(bytes);
	if (!mimeType) {
		return {
			receipt: null,
			error: 'Receipt must be a JPEG, PNG, WebP, or GIF image.'
		};
	}

	return {
		receipt: {
			mimeType,
			fileName: sanitizeReceiptFileName(value.name, mimeType),
			byteSize: bytes.byteLength,
			data: Buffer.from(bytes).toString('base64')
		}
	};
};
