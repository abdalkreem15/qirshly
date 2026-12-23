import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	execute: vi.fn()
}));

vi.mock('#lib/server/db/index.js', () => ({
	db: {
		execute: mocks.execute
	}
}));

import { cleanupExpiredContactMessages } from './contact-retention.js';

const queryText = (query: unknown): string => {
	const chunks =
		query && typeof query === 'object' && 'queryChunks' in query
			? (
					query as {
						queryChunks: Array<string | number | { value?: unknown }>;
					}
				).queryChunks
			: [];
	return chunks
		.map((chunk) => {
			if (typeof chunk === 'string' || typeof chunk === 'number') return String(chunk);
			if (chunk && typeof chunk === 'object' && Array.isArray(chunk.value)) {
				return chunk.value.join('');
			}
			if (chunk && typeof chunk === 'object' && 'value' in chunk) {
				return String(chunk.value);
			}
			return '';
		})
		.join('');
};

describe('cleanupExpiredContactMessages', () => {
	beforeEach(() => {
		mocks.execute.mockReset();
	});

	it('deletes messages past the cutoff while skipping active notification claims', async () => {
		mocks.execute.mockResolvedValue({ rows: [{ id: 'a' }, { id: 'b' }] });

		await expect(cleanupExpiredContactMessages(7)).resolves.toBe(2);

		expect(mocks.execute).toHaveBeenCalledTimes(1);
		const text = queryText(mocks.execute.mock.calls[0][0]);
		expect(text).toContain('DELETE FROM contact_messages');
		expect(text).toContain('created_at <=');
		expect(text).toContain('notification_claimed_until IS NULL');
		expect(text).toContain('notification_claimed_until <= clock_timestamp()');
		expect(text).toContain('FOR UPDATE SKIP LOCKED');
		expect(text).toContain('RETURNING id');
	});

	it('propagates database errors so the cron can report and isolate the failure', async () => {
		mocks.execute.mockRejectedValue(new Error('database unavailable'));

		await expect(cleanupExpiredContactMessages(7)).rejects.toThrow('database unavailable');
	});
});
