const concat = (...parts: Array<Uint8Array | number[]>): Uint8Array => {
	const total = parts.reduce((sum, part) => sum + part.length, 0);
	const output = new Uint8Array(total);
	let offset = 0;
	for (const part of parts) {
		output.set(part instanceof Uint8Array ? part : Uint8Array.from(part), offset);
		offset += part.length;
	}
	return output;
};

const ascii = (value: string): number[] => [...value].map((character) => character.charCodeAt(0));

const uint16Be = (value: number): number[] => [(value >> 8) & 0xff, value & 0xff];

const uint32Be = (value: number): number[] => [
	(value >>> 24) & 0xff,
	(value >>> 16) & 0xff,
	(value >>> 8) & 0xff,
	value & 0xff
];

const uint32Le = (value: number): number[] => [
	value & 0xff,
	(value >>> 8) & 0xff,
	(value >>> 16) & 0xff,
	(value >>> 24) & 0xff
];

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

const crc32 = (bytes: Uint8Array): number => {
	let crc = 0xffffffff;
	for (const byte of bytes) {
		crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
	}
	return (crc ^ 0xffffffff) >>> 0;
};

const pngChunk = (type: string, data: number[]): Uint8Array => {
	const body = concat(ascii(type), data);
	return concat(uint32Be(data.length), body, uint32Be(crc32(body)));
};

export const makePng = (): Uint8Array =>
	concat(
		[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
		pngChunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]),
		pngChunk('IDAT', [0x78, 0x9c, 0x03, 0x00, 0x00, 0x00, 0x00, 0x01]),
		pngChunk('IEND', [])
	);

export const makeJpeg = (): Uint8Array =>
	concat(
		[0xff, 0xd8],
		[0xff, 0xe0],
		uint16Be(16),
		ascii('JFIF\u0000'),
		[1, 1, 0, 0, 1, 0, 1, 0, 0],
		[0xff, 0xc0],
		uint16Be(11),
		[8],
		uint16Be(1),
		uint16Be(1),
		[1, 1, 0x11, 0],
		[0xff, 0xda],
		uint16Be(8),
		[1, 1, 0, 0, 63, 0],
		[0x00],
		[0xff, 0xd9]
	);

export const makeGif = (): Uint8Array =>
	concat(
		ascii('GIF89a'),
		uint16Be(1),
		uint16Be(1),
		[0x00, 0x00, 0x00],
		[0x2c, 0, 0, 0, 0, 0, 1, 0, 1, 0],
		[2],
		[2, 0x44, 0x01],
		[0],
		[0x3b]
	);

export const makeWebp = (): Uint8Array => {
	const chunk = concat(ascii('VP8L'), uint32Le(5), [0x2f, 0, 0, 0, 0], [0]);
	return concat(ascii('RIFF'), uint32Le(4 + chunk.length), ascii('WEBP'), chunk);
};

export const IMAGE_FIXTURES = {
	'image/png': { bytes: makePng(), extension: 'png', name: 'scan.png' },
	'image/jpeg': { bytes: makeJpeg(), extension: 'jpg', name: 'photo.jpg' },
	'image/gif': { bytes: makeGif(), extension: 'gif', name: 'anim.gif' },
	'image/webp': { bytes: makeWebp(), extension: 'webp', name: 'image.webp' }
} as const;
