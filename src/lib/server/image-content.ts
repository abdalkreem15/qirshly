import {
	CONTACT_ATTACHMENT_MIME_TYPES,
	normalizeContactAttachmentMime,
	type ContactAttachmentMimeType
} from '#lib/contact-attachment.js';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const ascii = (bytes: Uint8Array, offset: number, length: number): string => {
	if (offset < 0 || offset + length > bytes.length) return '';
	let value = '';
	for (let index = 0; index < length; index += 1) {
		value += String.fromCharCode(bytes[offset + index]);
	}
	return value;
};

const readUint16Be = (bytes: Uint8Array, offset: number): number =>
	(bytes[offset] << 8) | bytes[offset + 1];

const readUint32Be = (bytes: Uint8Array, offset: number): number =>
	((bytes[offset] << 24) |
		(bytes[offset + 1] << 16) |
		(bytes[offset + 2] << 8) |
		bytes[offset + 3]) >>>
	0;

const readUint24Le = (bytes: Uint8Array, offset: number): number =>
	bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);

const readUint32Le = (bytes: Uint8Array, offset: number): number =>
	(bytes[offset] |
		(bytes[offset + 1] << 8) |
		(bytes[offset + 2] << 16) |
		(bytes[offset + 3] << 24)) >>>
	0;

const CRC32_TABLE = (() => {
	const table = new Uint32Array(256);
	for (let index = 0; index < 256; index += 1) {
		let value = index;
		for (let bit = 0; bit < 8; bit += 1) {
			value = (value & 1) !== 0 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
		}
		table[index] = value >>> 0;
	}
	return table;
})();

const crc32 = (bytes: Uint8Array, start: number, end: number): number => {
	let crc = 0xffffffff;
	for (let index = start; index < end; index += 1) {
		crc = CRC32_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
};

const isPngBitDepthValidForColorType = (bitDepth: number, colorType: number): boolean => {
	switch (colorType) {
		case 0:
			return (
				bitDepth === 1 || bitDepth === 2 || bitDepth === 4 || bitDepth === 8 || bitDepth === 16
			);
		case 2:
		case 4:
		case 6:
			return bitDepth === 8 || bitDepth === 16;
		case 3:
			return bitDepth === 1 || bitDepth === 2 || bitDepth === 4 || bitDepth === 8;
		default:
			return false;
	}
};

const isValidPng = (bytes: Uint8Array): boolean => {
	if (bytes.length < 45 || !PNG_SIGNATURE.every((value, index) => bytes[index] === value)) {
		return false;
	}

	let offset = 8;
	let sawHeader = false;
	let sawImageData = false;

	while (offset + 12 <= bytes.length) {
		const length = readUint32Be(bytes, offset);
		const type = ascii(bytes, offset + 4, 4);
		const dataStart = offset + 8;
		const dataEnd = dataStart + length;
		const chunkEnd = dataEnd + 4;
		if (!/^[A-Za-z]{4}$/.test(type) || chunkEnd > bytes.length) return false;

		const expectedCrc = readUint32Be(bytes, dataEnd);
		if (crc32(bytes, offset + 4, dataEnd) !== expectedCrc) return false;

		if (!sawHeader) {
			if (type !== 'IHDR' || length !== 13) return false;
			const width = readUint32Be(bytes, dataStart);
			const height = readUint32Be(bytes, dataStart + 4);
			const bitDepth = bytes[dataStart + 8];
			const colorType = bytes[dataStart + 9];
			const compression = bytes[dataStart + 10];
			const filter = bytes[dataStart + 11];
			const interlace = bytes[dataStart + 12];
			if (
				width === 0 ||
				height === 0 ||
				!isPngBitDepthValidForColorType(bitDepth, colorType) ||
				compression !== 0 ||
				filter !== 0 ||
				(interlace !== 0 && interlace !== 1)
			) {
				return false;
			}
			sawHeader = true;
		} else if (type === 'IHDR') {
			return false;
		}

		if (type === 'IDAT') sawImageData = true;
		offset = chunkEnd;

		if (type === 'IEND') {
			return length === 0 && sawImageData && offset === bytes.length;
		}
	}

	return false;
};

const isSofMarker = (marker: number): boolean =>
	(marker >= 0xc0 && marker <= 0xc3) ||
	(marker >= 0xc5 && marker <= 0xc7) ||
	(marker >= 0xc9 && marker <= 0xcb) ||
	(marker >= 0xcd && marker <= 0xcf);

const isStandaloneJpegMarker = (marker: number): boolean =>
	marker === 0x01 || marker === 0xd8 || (marker >= 0xd0 && marker <= 0xd7);

const isValidJpeg = (bytes: Uint8Array): boolean => {
	if (
		bytes.length < 14 ||
		bytes[0] !== 0xff ||
		bytes[1] !== 0xd8 ||
		bytes[bytes.length - 2] !== 0xff ||
		bytes[bytes.length - 1] !== 0xd9
	) {
		return false;
	}

	let offset = 2;
	let sawFrame = false;
	let sawScan = false;

	while (offset < bytes.length) {
		if (bytes[offset] !== 0xff) return false;
		while (offset < bytes.length && bytes[offset] === 0xff) offset += 1;
		if (offset >= bytes.length) return false;

		const marker = bytes[offset];
		offset += 1;

		if (marker === 0x00 || marker === 0xd8) return false;
		if (marker === 0xd9) {
			return sawFrame && sawScan && offset === bytes.length;
		}
		if (isStandaloneJpegMarker(marker)) continue;

		if (offset + 2 > bytes.length) return false;
		const segmentLength = readUint16Be(bytes, offset);
		if (segmentLength < 2 || offset + segmentLength > bytes.length) return false;

		const dataStart = offset + 2;
		const dataEnd = offset + segmentLength;

		if (isSofMarker(marker)) {
			if (segmentLength < 8) return false;
			const height = readUint16Be(bytes, dataStart + 1);
			const width = readUint16Be(bytes, dataStart + 3);
			if (width === 0 || height === 0) return false;
			sawFrame = true;
		}

		if (marker === 0xda) {
			if (segmentLength < 6) return false;
			sawScan = true;
			offset = dataEnd;

			while (offset < bytes.length) {
				if (bytes[offset] !== 0xff) {
					offset += 1;
					continue;
				}
				let next = offset + 1;
				while (next < bytes.length && bytes[next] === 0xff) next += 1;
				if (next >= bytes.length) return false;

				const nextMarker = bytes[next];
				if (nextMarker === 0x00 || (nextMarker >= 0xd0 && nextMarker <= 0xd7)) {
					offset = next + 1;
					continue;
				}
				// Leave the outer parser positioned on the next real marker.
				offset = next - 1;
				break;
			}
			continue;
		}

		offset = dataEnd;
	}

	return false;
};

const skipGifSubBlocks = (bytes: Uint8Array, offset: number): number | null => {
	let cursor = offset;
	while (cursor < bytes.length) {
		const length = bytes[cursor];
		cursor += 1;
		if (length === 0) return cursor;
		if (cursor + length > bytes.length) return null;
		cursor += length;
	}
	return null;
};

const isValidGif = (bytes: Uint8Array): boolean => {
	const header = ascii(bytes, 0, 6);
	if (header !== 'GIF87a' && header !== 'GIF89a') return false;
	if (bytes.length < 14) return false;

	const width = readUint16Be(bytes, 6);
	const height = readUint16Be(bytes, 8);
	if (width === 0 || height === 0) return false;

	const packed = bytes[10];
	let offset = 13;
	if ((packed & 0x80) !== 0) {
		const globalColorTableSize = 3 * 2 ** ((packed & 0x07) + 1);
		offset += globalColorTableSize;
		if (offset > bytes.length) return false;
	}

	let sawImage = false;

	while (offset < bytes.length) {
		const introducer = bytes[offset];
		offset += 1;

		if (introducer === 0x3b) {
			return sawImage && offset === bytes.length;
		}

		if (introducer === 0x21) {
			if (offset >= bytes.length) return false;
			offset += 1; // extension label
			const nextOffset = skipGifSubBlocks(bytes, offset);
			if (nextOffset === null) return false;
			offset = nextOffset;
			continue;
		}

		if (introducer === 0x2c) {
			if (offset + 9 > bytes.length) return false;
			const imageWidth = readUint16Be(bytes, offset + 4);
			const imageHeight = readUint16Be(bytes, offset + 6);
			const imagePacked = bytes[offset + 8];
			if (imageWidth === 0 || imageHeight === 0) return false;
			offset += 9;

			if ((imagePacked & 0x80) !== 0) {
				const localColorTableSize = 3 * 2 ** ((imagePacked & 0x07) + 1);
				offset += localColorTableSize;
				if (offset > bytes.length) return false;
			}

			if (offset >= bytes.length) return false;
			const lzwMinimumCodeSize = bytes[offset];
			if (lzwMinimumCodeSize < 2 || lzwMinimumCodeSize > 8) return false;
			offset += 1;

			const nextOffset = skipGifSubBlocks(bytes, offset);
			if (nextOffset === null) return false;
			offset = nextOffset;
			sawImage = true;
			continue;
		}

		return false;
	}

	return false;
};

const isValidVp8 = (data: Uint8Array, offset: number, size: number): boolean => {
	if (size < 10) return false;
	if ((data[offset] & 0x01) !== 0) return false; // key frames only
	if (data[offset + 3] !== 0x9d || data[offset + 4] !== 0x01 || data[offset + 5] !== 0x2a) {
		return false;
	}
	const width = readUint16Be(data, offset + 6) & 0x3fff;
	const height = readUint16Be(data, offset + 8) & 0x3fff;
	return width > 0 && height > 0;
};

const isValidVp8l = (data: Uint8Array, offset: number, size: number): boolean => {
	if (size < 5 || data[offset] !== 0x2f) return false;
	const bits = readUint32Le(data, offset + 1);
	const width = 1 + (bits & 0x3fff);
	const height = 1 + ((bits >>> 14) & 0x3fff);
	return width > 0 && height > 0;
};

const isValidWebp = (bytes: Uint8Array): boolean => {
	if (
		bytes.length < 20 ||
		ascii(bytes, 0, 4) !== 'RIFF' ||
		ascii(bytes, 8, 4) !== 'WEBP' ||
		readUint32Le(bytes, 4) + 8 !== bytes.length
	) {
		return false;
	}

	let offset = 12;
	let sawImage = false;
	let sawVp8x = false;

	while (offset + 8 <= bytes.length) {
		const chunkType = ascii(bytes, offset, 4);
		const chunkSize = readUint32Le(bytes, offset + 4);
		const dataStart = offset + 8;
		const dataEnd = dataStart + chunkSize;
		const paddedEnd = dataEnd + (chunkSize % 2);
		if (!/^[A-Za-z0-9 ]{4}$/.test(chunkType) || paddedEnd > bytes.length) return false;

		if (chunkType === 'VP8 ') {
			if (!isValidVp8(bytes, dataStart, chunkSize)) return false;
			sawImage = true;
		} else if (chunkType === 'VP8L') {
			if (!isValidVp8l(bytes, dataStart, chunkSize)) return false;
			sawImage = true;
		} else if (chunkType === 'VP8X') {
			if (chunkSize < 10 || sawVp8x || offset !== 12) return false;
			const width = 1 + readUint24Le(bytes, dataStart + 4);
			const height = 1 + readUint24Le(bytes, dataStart + 7);
			if (width === 0 || height === 0) return false;
			sawVp8x = true;
		} else if (chunkType === 'ANMF') {
			if (!sawVp8x || chunkSize < 16) return false;
			const frameWidth = 1 + readUint24Le(bytes, dataStart + 6);
			const frameHeight = 1 + readUint24Le(bytes, dataStart + 9);
			if (frameWidth === 0 || frameHeight === 0) return false;
			sawImage = true;
		}

		offset = paddedEnd;
	}

	return sawImage && offset === bytes.length;
};

/** Detects and structurally checks a supported contact image format. */
export const sniffContactAttachmentMime = (bytes: Uint8Array): ContactAttachmentMimeType | null => {
	if (isValidPng(bytes)) return 'image/png';
	if (isValidJpeg(bytes)) return 'image/jpeg';
	if (isValidGif(bytes)) return 'image/gif';
	if (isValidWebp(bytes)) return 'image/webp';
	return null;
};

export const validateContactAttachmentBytes = (
	bytes: Uint8Array,
	declaredMime?: string | null
): ContactAttachmentMimeType | null => {
	const detected = sniffContactAttachmentMime(bytes);
	if (!detected) return null;

	const normalizedDeclared = (declaredMime ?? '').trim();
	if (!normalizedDeclared) return detected;

	const declared = normalizeContactAttachmentMime(normalizedDeclared);
	if (!declared || declared !== detected) return null;

	return detected;
};

export const isSupportedContactAttachmentDeclaredMime = (
	value: string | null | undefined
): boolean => !value || normalizeContactAttachmentMime(value) !== null;

export const CONTACT_ATTACHMENT_MIME_SET = new Set<string>(CONTACT_ATTACHMENT_MIME_TYPES);
