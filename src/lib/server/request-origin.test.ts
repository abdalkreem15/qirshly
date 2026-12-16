import { describe, expect, it } from 'vitest';
import { isSameOriginRequest, resolvePublicOrigin } from './request-origin.js';

const makeRequest = (headers: Record<string, string>): Pick<Request, 'headers'> => ({
	headers: new Headers(headers)
});

const origin = 'https://qirshly.example';

describe('isSameOriginRequest', () => {
	it('accepts a matching Origin header', () => {
		expect(isSameOriginRequest(makeRequest({ origin }), origin)).toBe(true);
	});

	it('rejects cross-origin and opaque origins', () => {
		expect(isSameOriginRequest(makeRequest({ origin: 'https://evil.example' }), origin)).toBe(
			false
		);
		expect(isSameOriginRequest(makeRequest({ origin: 'null' }), origin)).toBe(false);
	});

	it('checks Sec-Fetch-Site when present', () => {
		expect(
			isSameOriginRequest(makeRequest({ origin, 'sec-fetch-site': 'cross-site' }), origin)
		).toBe(false);
		expect(
			isSameOriginRequest(makeRequest({ origin, 'sec-fetch-site': 'same-origin' }), origin)
		).toBe(true);
	});

	it('falls back to a matching Referer only when Origin is absent', () => {
		expect(isSameOriginRequest(makeRequest({ referer: `${origin}/contact` }), origin)).toBe(true);
		expect(
			isSameOriginRequest(makeRequest({ referer: 'https://evil.example/contact' }), origin)
		).toBe(false);
		expect(
			isSameOriginRequest(
				makeRequest({ origin: 'https://evil.example', referer: `${origin}/contact` }),
				origin
			)
		).toBe(false);
	});

	it('rejects requests with no Origin or Referer', () => {
		expect(isSameOriginRequest(makeRequest({}), origin)).toBe(false);
	});
});

describe('resolvePublicOrigin', () => {
	it('uses a valid configured APP_URL origin', () => {
		expect(resolvePublicOrigin('https://qirshly.example/app', origin)).toBe(origin);
		expect(resolvePublicOrigin('https://qirshly.example/', origin)).toBe('https://qirshly.example');
	});

	it('falls back to the request origin when unset or invalid', () => {
		expect(resolvePublicOrigin(undefined, origin)).toBe(origin);
		expect(resolvePublicOrigin('', origin)).toBe(origin);
		expect(resolvePublicOrigin('not a url', origin)).toBe(origin);
		expect(resolvePublicOrigin('javascript:alert(1)', origin)).toBe(origin);
	});
});
