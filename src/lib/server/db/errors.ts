/**
 * Detects a PostgreSQL unique-constraint violation (SQLSTATE 23505) across the
 * shapes the Neon serverless driver may surface it in.
 */
export function isUniqueViolation(error: unknown): boolean {
	if (typeof error !== 'object' || error === null) return false;

	const candidate = error as {
		code?: unknown;
		cause?: { code?: unknown };
	};

	return candidate.code === '23505' || candidate.cause?.code === '23505';
}
