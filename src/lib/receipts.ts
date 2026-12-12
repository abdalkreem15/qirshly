export const RECEIPT_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const;

export type ReceiptMimeType = (typeof RECEIPT_MIME_TYPES)[number];

export const MAX_RECEIPT_BYTES = 1024 * 1024;
export const MAX_RECEIPT_STORAGE_BYTES_PER_USER = 50 * 1024 * 1024;
export const MAX_RECEIPT_FILENAME_LENGTH = 160;

export const RECEIPT_FILE_ACCEPT = 'image/*';

export interface ReceiptSummary {
	fileName: string;
	mimeType: ReceiptMimeType;
	byteSize: number;
}

const PASSTHROUGH_MIME_TYPES = new Set<string>(RECEIPT_MIME_TYPES);

export const formatFileSize = (bytes: number): string => {
	if (bytes < 1024) return `${bytes} B`;
	if (bytes < 1024 * 1024) {
		const kilobytes = bytes / 1024;
		return `${kilobytes >= 10 ? Math.round(kilobytes) : kilobytes.toFixed(1)} KB`;
	}
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const getReceiptExtension = (mimeType: ReceiptMimeType): string => {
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

export const replaceReceiptExtension = (name: string, extension: string): string => {
	const stem = name.replace(/\.[^./\\]+$/, '').trim() || 'receipt';
	return `${stem}.${extension}`;
};

const canvasToBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> =>
	new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));

const decodeImage = async (file: File): Promise<ImageBitmap | HTMLImageElement> => {
	if (typeof createImageBitmap === 'function') {
		try {
			return await createImageBitmap(file);
		} catch {
			// Fall back to an <img> below; some browsers cannot decode every format.
		}
	}

	return await new Promise((resolve, reject) => {
		const url = URL.createObjectURL(file);
		const image = new Image();
		image.onload = () => {
			URL.revokeObjectURL(url);
			resolve(image);
		};
		image.onerror = () => {
			URL.revokeObjectURL(url);
			reject(new Error('Could not read that image. Try a different photo.'));
		};
		image.src = url;
	});
};

/**
 * Resizes and re-encodes large receipt photos in the browser so most phone
 * camera images fit the upload limit. Small supported images pass through
 * untouched. The resulting file is what the form submits.
 */
export const prepareReceiptImage = async (file: File): Promise<File> => {
	if (PASSTHROUGH_MIME_TYPES.has(file.type) && file.size <= MAX_RECEIPT_BYTES) {
		return file;
	}

	if (file.type && !file.type.startsWith('image/')) {
		throw new Error('Receipt must be a JPEG, PNG, WebP, or GIF image.');
	}

	const decoded = await decodeImage(file);
	const sourceWidth = decoded.width;
	const sourceHeight = decoded.height;

	if (!sourceWidth || !sourceHeight) {
		throw new Error('Could not read that image. Try a different photo.');
	}

	const canvas = document.createElement('canvas');
	const context = canvas.getContext('2d');
	if (!context) throw new Error('Could not read that image. Try a different photo.');

	try {
		for (const maxDimension of [1600, 1280, 1024, 800, 640]) {
			const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
			const width = Math.max(1, Math.round(sourceWidth * scale));
			const height = Math.max(1, Math.round(sourceHeight * scale));

			canvas.width = width;
			canvas.height = height;
			context.drawImage(decoded, 0, 0, width, height);

			for (const quality of [0.85, 0.7, 0.55, 0.4]) {
				const blob = await canvasToBlob(canvas, quality);
				if (blob && blob.size <= MAX_RECEIPT_BYTES) {
					return new File([blob], replaceReceiptExtension(file.name, 'jpg'), {
						type: 'image/jpeg',
						lastModified: Date.now()
					});
				}
			}
		}
	} finally {
		if ('close' in decoded) decoded.close();
	}

	throw new Error('Receipt image is too large. Choose an image under 1 MB.');
};
