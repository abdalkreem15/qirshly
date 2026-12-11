import type { ParsedImportRow } from './csv.js';

export interface ExistingTransactionKey {
	date: string;
	title: string;
	amount: number;
	type: string;
	category: string;
}

export interface ImportDedupeResult {
	newRows: ParsedImportRow[];
	duplicates: ParsedImportRow[];
}

const normalizeForFingerprint = (value: string): string =>
	value.replace(/\s+/g, ' ').trim().toLowerCase();

export const transactionFingerprint = (row: {
	date: string;
	type: string;
	title: string;
	amount: number;
	category: string;
}): string =>
	[
		row.date,
		row.type,
		normalizeForFingerprint(row.title),
		row.amount.toFixed(2),
		normalizeForFingerprint(row.category)
	].join('\u0000');

/**
 * Treats the CSV as a multiset: each existing transaction can absorb one matching
 * imported row. Extra copies in the file are still imported, and a re-import of the
 * same file produces no new rows.
 */
export function splitImportRows(
	rows: ParsedImportRow[],
	existing: ExistingTransactionKey[],
	importDuplicates = false
): ImportDedupeResult {
	if (importDuplicates) {
		return { newRows: rows, duplicates: [] };
	}

	const available = new Map<string, number>();
	for (const item of existing) {
		const key = transactionFingerprint(item);
		available.set(key, (available.get(key) ?? 0) + 1);
	}

	const newRows: ParsedImportRow[] = [];
	const duplicates: ParsedImportRow[] = [];

	for (const row of rows) {
		const key = transactionFingerprint(row);
		const remaining = available.get(key) ?? 0;

		if (remaining > 0) {
			available.set(key, remaining - 1);
			duplicates.push(row);
		} else {
			newRows.push(row);
		}
	}

	return { newRows, duplicates };
}
