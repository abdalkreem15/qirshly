import { timingSafeEqual } from 'node:crypto';

export const isCronRequestAuthorized = (request: Request, secret: string): boolean => {
	if (!secret) return false;

	const header = request.headers.get('authorization') ?? '';
	const expected = `Bearer ${secret}`;
	const actualBytes = Buffer.from(header);
	const expectedBytes = Buffer.from(expected);

	return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
};
