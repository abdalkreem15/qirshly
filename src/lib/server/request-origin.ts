const parseOrigin = (value: string): string | null => {
	try {
		const url = new URL(value);
		if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
		return url.origin;
	} catch {
		return null;
	}
};

/**
 * Resolves the canonical public origin used in verification links. Falls back
 * to the request origin when APP_URL is unset or invalid, so development and
 * preview deployments work without extra configuration.
 */
export const resolvePublicOrigin = (
	configuredOrigin: string | undefined,
	requestOrigin: string
): string => {
	const trimmed = (configuredOrigin ?? '').trim();
	if (!trimmed) return requestOrigin;
	return parseOrigin(trimmed) ?? requestOrigin;
};

/**
 * Explicit same-origin check for contact actions. SvelteKit also checks Origin
 * for form posts in production; this keeps verification and submission safe in
 * every environment and rejects requests with no verifiable origin at all.
 */
export const isSameOriginRequest = (
	request: Pick<Request, 'headers'>,
	expectedOrigin: string
): boolean => {
	const fetchSite = request.headers.get('sec-fetch-site');
	if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return false;

	const origin = request.headers.get('origin');
	if (origin !== null) {
		return parseOrigin(origin) === parseOrigin(expectedOrigin);
	}

	const referer = request.headers.get('referer');
	if (referer) {
		return parseOrigin(referer) === parseOrigin(expectedOrigin);
	}

	return false;
};
