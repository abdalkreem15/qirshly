import { describe, expect, it } from 'vitest';
import { readFormData } from './input-validation.js';

describe('readFormData', () => {
	it('parses a valid multipart form body including one file', async () => {
		const body = new FormData();
		body.set('message', 'hello');
		body.set('attachment', new File(['image'], 'scan.png', { type: 'image/png' }));
		const request = new Request('https://qirshly.test/contact', {
			method: 'POST',
			body
		});

		const parsed = await readFormData(request);
		expect(parsed).not.toBe(null);
		expect(parsed?.get('message')).toBe('hello');
		expect(parsed?.get('attachment')).toBeInstanceOf(File);
	});

	it('returns an empty form instead of throwing for malformed multipart bodies', async () => {
		const request = new Request('https://qirshly.test/contact', {
			method: 'POST',
			headers: { 'content-type': 'multipart/form-data; boundary=broken' },
			body: '--different-boundary\r\nContent-Disposition: form-data; name="message"\r\n\r\nhello\r\n--different-boundary--\r\n'
		});
		const parsed = await readFormData(request);

		expect(parsed).toBeInstanceOf(FormData);
		expect([...(parsed?.keys() ?? [])]).toEqual([]);
	});

	it('rejects bodies larger than the configured limit', async () => {
		const request = new Request('https://qirshly.test/contact', {
			method: 'POST',
			body: '12345678901'
		});
		await expect(readFormData(request, 10)).resolves.toBe(null);

		const declaredTooLarge = new Request('https://qirshly.test/contact', {
			method: 'POST',
			headers: { 'content-length': '11' },
			body: '1234567890'
		});
		await expect(readFormData(declaredTooLarge, 10)).resolves.toBe(null);
	});
});
