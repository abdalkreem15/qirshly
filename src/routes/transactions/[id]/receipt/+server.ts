import { db } from '#lib/server/db/index.js';
import { transactionReceipts } from '#lib/server/db/schema.js';
import { isValidUuid } from '#lib/server/input-validation.js';
import { error, type RequestHandler } from '@sveltejs/kit';
import { and, eq } from 'drizzle-orm';

export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(401, 'Please sign in to view receipts.');
	}

	const id = params.id;
	if (!id || !isValidUuid(id)) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(404, 'Receipt not found.');
	}

	const [receipt] = await db
		.select()
		.from(transactionReceipts)
		.where(
			and(eq(transactionReceipts.transactionId, id), eq(transactionReceipts.userId, locals.user.id))
		);

	if (!receipt) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw error(404, 'Receipt not found.');
	}

	const bytes = Buffer.from(receipt.data, 'base64');

	return new Response(bytes, {
		headers: {
			'Content-Type': receipt.mimeType,
			'Content-Length': String(bytes.byteLength),
			'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(receipt.fileName)}`,
			'Cache-Control': 'private, no-store',
			'Content-Security-Policy': "default-src 'none'; sandbox",
			'Cross-Origin-Resource-Policy': 'same-origin',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
