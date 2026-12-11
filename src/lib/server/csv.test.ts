import { describe, expect, it } from 'vitest';
import { parseImportAmount, parseImportCsv, parseImportDate } from './csv.js';

describe('parseImportAmount', () => {
	it('parses plain and thousands-separated amounts', () => {
		expect(parseImportAmount('1234.56')).toBe(1234.56);
		expect(parseImportAmount('1,234.56')).toBe(1234.56);
		expect(parseImportAmount('EGP 1,234')).toBe(1234);
	});

	it('parses decimal commas and parenthesised negatives', () => {
		expect(parseImportAmount('1.234,56')).toBe(1234.56);
		expect(parseImportAmount('(1,234.50)')).toBe(-1234.5);
		expect(parseImportAmount('-42.10')).toBe(-42.1);
	});

	it('rejects non-numeric values', () => {
		expect(parseImportAmount('')).toBeNull();
		expect(parseImportAmount('abc')).toBeNull();
	});
});

describe('parseImportDate', () => {
	it('accepts ISO dates automatically', () => {
		expect(parseImportDate('2024-02-29', 'auto')).toBe('2024-02-29');
		expect(parseImportDate('2024/2/9', 'ymd')).toBe('2024-02-09');
	});

	it('honours day-first and month-first formats', () => {
		expect(parseImportDate('31/01/2024', 'dmy')).toBe('2024-01-31');
		expect(parseImportDate('01/31/2024', 'mdy')).toBe('2024-01-31');
	});

	it('always accepts unambiguous ISO dates', () => {
		expect(parseImportDate('2024-01-31', 'dmy')).toBe('2024-01-31');
		expect(parseImportDate('2024-01-31', 'mdy')).toBe('2024-01-31');
	});

	it('rejects invalid calendar dates', () => {
		expect(parseImportDate('2023-02-29', 'auto')).toBeNull();
		expect(parseImportDate('not-a-date', 'auto')).toBeNull();
	});
});

describe('parseImportCsv', () => {
	it('parses quoted commas, newlines, and a BOM', () => {
		const csv = [
			'\uFEFFDate,Title,Amount,Type,Category',
			'2024-01-02,"Coffee, large",12.50,expense,Food',
			'2024-01-03,"Note with',
			'a line break",20,income,Salary'
		].join('\n');

		const result = parseImportCsv(csv, { dateFormat: 'auto' });

		expect(result.fatal).toBeNull();
		expect(result.totalRows).toBe(2);
		expect(result.invalid).toHaveLength(0);
		expect(result.rows).toHaveLength(2);
		expect(result.rows[0]).toMatchObject({
			date: '2024-01-02',
			title: 'Coffee, large',
			amount: 12.5,
			type: 'expense',
			category: 'Food'
		});
		expect(result.rows[1].title).toBe('Note with a line break');
	});

	it('detects semicolon delimiters and Arabic headers', () => {
		const csv = ['التاريخ;العنوان;المبلغ;النوع', '05/02/2024;بقالة;250,75;مصروف'].join('\n');

		const result = parseImportCsv(csv, { dateFormat: 'dmy' });

		expect(result.fatal).toBeNull();
		expect(result.rows).toHaveLength(1);
		expect(result.rows[0]).toMatchObject({
			date: '2024-02-05',
			title: 'بقالة',
			amount: 250.75,
			type: 'expense',
			category: 'General'
		});
	});

	it('infers type from signed amounts when the type column is absent', () => {
		const csv = ['Date,Description,Amount', '2024-01-01,Paycheck,500', '2024-01-02,Rent,-300'].join(
			'\n'
		);

		const result = parseImportCsv(csv, { dateFormat: 'auto' });

		expect(result.rows.map((row) => row.type)).toEqual(['income', 'expense']);
		expect(result.rows.map((row) => row.amount)).toEqual([500, 300]);
	});

	it('round-trips the localized values produced by qirshly exports', () => {
		const csv = [
			'التاريخ,النوع,العنوان,الفئة,المبلغ',
			'2024-01-05,الدخل,راتب,Salary,5000',
			'2024-01-06,المصروف,بقالة,Food,250'
		].join('\n');

		const result = parseImportCsv(csv, { dateFormat: 'auto' });

		expect(result.fatal).toBeNull();
		expect(result.invalid).toHaveLength(0);
		expect(result.rows.map((row) => row.type)).toEqual(['income', 'expense']);
	});

	it('reports invalid rows without aborting the file', () => {
		const csv = [
			'Date,Title,Amount,Type',
			'2024-01-01,Valid,10,expense',
			'2024-01-01,Too long,abc,expense',
			',Missing date,10,expense',
			'2024-01-02,,10,expense'
		].join('\n');

		const result = parseImportCsv(csv, { dateFormat: 'auto' });

		expect(result.rows).toHaveLength(1);
		expect(result.totalRows).toBe(4);
		expect(result.invalid).toEqual([
			{ sourceRow: 3, reason: 'invalid_amount' },
			{ sourceRow: 4, reason: 'missing_date' },
			{ sourceRow: 5, reason: 'missing_title' }
		]);
	});

	it('fails when required headers are missing', () => {
		const result = parseImportCsv('Date,Title\n2024-01-01,No amount', { dateFormat: 'auto' });
		expect(result.fatal).toBe('missing_headers');
	});

	it('fails on empty input', () => {
		expect(parseImportCsv('   ', { dateFormat: 'auto' }).fatal).toBe('empty_file');
	});
});
