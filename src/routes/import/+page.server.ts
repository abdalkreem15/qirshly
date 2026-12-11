import { fail, redirect } from '@sveltejs/kit';
import { and, eq, gte, lte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { transactions } from '#lib/server/db/schema.js';
import {
	parseImportCsv,
	type ImportDateFormat,
	type ImportInvalidReason
} from '#lib/server/csv.js';
import { splitImportRows } from '#lib/server/import-dedupe.js';
import {
	IMPORT_BATCH_SIZE,
	MAX_IMPORT_FILE_BYTES,
	MAX_IMPORT_ROWS,
	MAX_REQUEST_BODY_BYTES,
	MAX_TRANSACTIONS_PER_USER,
	readFormData
} from '#lib/server/input-validation.js';
import type { Actions, PageServerLoad } from './$types';

const DATE_FORMATS = new Set<ImportDateFormat>(['auto', 'ymd', 'dmy', 'mdy']);

const getFormString = (data: FormData, key: string): string => {
	const value = data.get(key);
	return typeof value === 'string' ? value : '';
};

export const load: PageServerLoad = ({ locals }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	return {};
};

export const actions: Actions = {
	importCsv: async ({ request, locals }) => {
		if (!locals.user) {
			return fail(401, { error: 'Please sign in to import transactions.' });
		}

		const data = await readFormData(request, MAX_IMPORT_FILE_BYTES + MAX_REQUEST_BODY_BYTES);
		if (!data) return fail(413, { error: 'Import file is too large.' });

		const userId = locals.user.id;

		const file = data.get('file');
		if (!(file instanceof File) || file.size === 0) {
			return fail(400, { error: 'Choose a CSV file to import.' });
		}
		if (file.size > MAX_IMPORT_FILE_BYTES) {
			return fail(413, { error: 'Import file is too large.' });
		}

		const requestedFormat = getFormString(data, 'dateFormat');
		const dateFormat: ImportDateFormat = DATE_FORMATS.has(requestedFormat as ImportDateFormat)
			? (requestedFormat as ImportDateFormat)
			: 'auto';
		const dryRun = data.has('dryRun');
		const importDuplicates = data.has('importDuplicates');

		const parsed = parseImportCsv(await file.text(), { dateFormat });

		if (parsed.fatal === 'empty_file') {
			return fail(400, { error: 'The CSV file is empty.' });
		}
		if (parsed.fatal === 'missing_headers') {
			return fail(400, {
				error: 'The CSV file is missing required columns (date, title, amount).'
			});
		}
		if (parsed.fatal === 'invalid_file') {
			return fail(400, { error: 'The CSV file could not be read.' });
		}
		if (parsed.totalRows > MAX_IMPORT_ROWS) {
			return fail(400, {
				error: `CSV file has too many rows. The limit is ${MAX_IMPORT_ROWS.toLocaleString('en')}.`
			});
		}

		const dates = parsed.rows.map((row) => row.date).sort();
		const existing =
			dates.length > 0
				? await db
						.select({
							date: transactions.date,
							title: transactions.title,
							amount: transactions.amount,
							type: transactions.type,
							category: transactions.category
						})
						.from(transactions)
						.where(
							and(
								eq(transactions.userId, userId),
								gte(transactions.date, dates[0]),
								lte(transactions.date, dates[dates.length - 1])
							)
						)
				: [];

		const { newRows, duplicates } = splitImportRows(parsed.rows, existing, importDuplicates);

		const [{ count: transactionCount }] = await db
			.select({ count: sql<number>`count(*)` })
			.from(transactions)
			.where(eq(transactions.userId, userId));

		if (Number(transactionCount) + newRows.length > MAX_TRANSACTIONS_PER_USER) {
			return fail(429, {
				error: 'Import would exceed the transaction limit. Delete some transactions first.'
			});
		}

		if (!dryRun && newRows.length > 0) {
			// Neon's HTTP driver has no interactive transactions. Inserting in
			// batches is safe because duplicate detection is idempotent, so a
			// failed import can simply be retried.
			for (let index = 0; index < newRows.length; index += IMPORT_BATCH_SIZE) {
				const batch = newRows.slice(index, index + IMPORT_BATCH_SIZE).map((row) => ({
					userId,
					title: row.title,
					amount: row.amount,
					type: row.type,
					category: row.category,
					date: row.date
				}));

				await db.insert(transactions).values(batch);
			}
		}

		const invalidRows: { sourceRow: number; reason: ImportInvalidReason }[] = parsed.invalid.slice(
			0,
			20
		);

		return {
			result: {
				dryRun,
				totalRows: parsed.totalRows,
				imported: dryRun ? 0 : newRows.length,
				wouldImport: newRows.length,
				duplicates: duplicates.length,
				invalid: parsed.invalid.length,
				duplicateRows: duplicates.slice(0, 20).map((row) => ({
					sourceRow: row.sourceRow,
					date: row.date,
					title: row.title,
					amount: row.amount,
					type: row.type
				})),
				invalidRows
			}
		};
	}
};
