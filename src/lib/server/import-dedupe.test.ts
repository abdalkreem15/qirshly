import { describe, expect, it } from 'vitest';
import type { ParsedImportRow } from './csv.js';
import { splitImportRows, transactionFingerprint } from './import-dedupe.js';

const row = (overrides: Partial<ParsedImportRow> = {}): ParsedImportRow => ({
	sourceRow: 2,
	date: '2024-01-01',
	title: 'Coffee',
	amount: 12.5,
	type: 'expense',
	category: 'Food',
	...overrides
});

describe('transactionFingerprint', () => {
	it('ignores case and extra whitespace', () => {
		expect(transactionFingerprint({ ...row(), title: '  COFFEE ', category: 'food' })).toBe(
			transactionFingerprint(row())
		);
	});

	it('includes the amount and date', () => {
		expect(transactionFingerprint(row({ amount: 12.5 }))).not.toBe(
			transactionFingerprint(row({ amount: 12.51 }))
		);
		expect(transactionFingerprint(row({ date: '2024-01-02' }))).not.toBe(
			transactionFingerprint(row())
		);
	});
});

describe('splitImportRows', () => {
	it('marks rows matching existing transactions as duplicates', () => {
		const result = splitImportRows([row(), row({ sourceRow: 3, title: 'Rent' })], [row()]);

		expect(result.duplicates).toHaveLength(1);
		expect(result.newRows).toHaveLength(1);
		expect(result.newRows[0].title).toBe('Rent');
	});

	it('treats identical existing rows as a multiset', () => {
		const result = splitImportRows(
			[row({ sourceRow: 2 }), row({ sourceRow: 3 })],
			[row(), row({ sourceRow: 99 })]
		);

		expect(result.duplicates).toHaveLength(2);
		expect(result.newRows).toHaveLength(0);
	});

	it('imports extra copies when the file has more occurrences than the database', () => {
		const result = splitImportRows(
			[row({ sourceRow: 2 }), row({ sourceRow: 3 }), row({ sourceRow: 4 })],
			[row()]
		);

		expect(result.duplicates).toHaveLength(1);
		expect(result.newRows.map((item) => item.sourceRow)).toEqual([3, 4]);
	});

	it('is idempotent when re-importing the same file', () => {
		const first = splitImportRows([row()], []);
		expect(first.newRows).toHaveLength(1);

		const second = splitImportRows([row()], first.newRows);
		expect(second.newRows).toHaveLength(0);
		expect(second.duplicates).toHaveLength(1);
	});

	it('imports everything when duplicates are explicitly allowed', () => {
		const result = splitImportRows([row()], [row()], true);

		expect(result.duplicates).toHaveLength(0);
		expect(result.newRows).toHaveLength(1);
	});
});
