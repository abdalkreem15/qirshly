import { parse } from 'csv-parse/sync';
import {
	MAX_CATEGORY_LENGTH,
	MAX_FINANCIAL_AMOUNT,
	MAX_TRANSACTION_TITLE_LENGTH,
	isValidDate
} from './input-validation.js';

export type ImportDateFormat = 'auto' | 'ymd' | 'dmy' | 'mdy';
export type ImportType = 'income' | 'expense';

export type ImportInvalidReason =
	| 'missing_title'
	| 'invalid_title'
	| 'invalid_category'
	| 'missing_date'
	| 'invalid_date'
	| 'invalid_amount'
	| 'invalid_type';

export interface ParsedImportRow {
	sourceRow: number;
	date: string;
	title: string;
	category: string;
	amount: number;
	type: ImportType;
}

export interface InvalidImportRow {
	sourceRow: number;
	reason: ImportInvalidReason;
}

export type ImportFatalError = 'empty_file' | 'missing_headers' | 'invalid_file';

export interface ImportParseResult {
	rows: ParsedImportRow[];
	invalid: InvalidImportRow[];
	totalRows: number;
	fatal: ImportFatalError | null;
}

type ImportColumn = 'date' | 'title' | 'type' | 'category' | 'amount';

const COLUMN_ALIASES: Record<ImportColumn, string[]> = {
	date: [
		'date',
		'transaction date',
		'value date',
		'posting date',
		'تاريخ',
		'التاريخ',
		'تاريخ المعاملة'
	],
	title: [
		'title',
		'description',
		'details',
		'name',
		'merchant',
		'narrative',
		'البيان',
		'الوصف',
		'العنوان',
		'التفاصيل',
		'اسم'
	],
	type: ['type', 'direction', 'transaction type', 'النوع', 'الاتجاه'],
	category: ['category', 'الفئة', 'التصنيف'],
	amount: ['amount', 'value', 'total', 'المبلغ', 'القيمة']
};

const DELIMITERS = [',', ';', '\t', '|'] as const;
const MAX_CSV_FIELD_LENGTH = 10_000;

const INCOME_ALIASES = new Set([
	'income',
	'credit',
	'deposit',
	'in',
	'دخل',
	'الدخل',
	'إيداع',
	'الإيداع',
	'إيراد',
	'الإيراد',
	'دائن'
]);
const EXPENSE_ALIASES = new Set([
	'expense',
	'debit',
	'withdrawal',
	'out',
	'مصروف',
	'المصروف',
	'سحب',
	'السحب',
	'مدين',
	'المدين',
	'خصم',
	'الخصم'
]);

const toLatinDigits = (value: string): string => {
	return value
		.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
		.replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
		.replace(/٫/g, '.')
		.replace(/٬/g, ',');
};

const normalizeHeader = (value: string): string =>
	toLatinDigits(value)
		.replace(/^\uFEFF/, '')
		.trim()
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.replace(/[:：]$/, '');

const normalizeText = (value: string): string => value.replace(/\s+/g, ' ').trim();

const detectDelimiter = (text: string): string => {
	const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0) ?? '';
	const counts = new Map<string, number>(DELIMITERS.map((delimiter) => [delimiter, 0]));

	let inQuotes = false;
	for (const char of firstLine) {
		if (char === '"') {
			inQuotes = !inQuotes;
			continue;
		}
		if (!inQuotes && counts.has(char)) {
			counts.set(char, (counts.get(char) ?? 0) + 1);
		}
	}

	let delimiter = ',';
	let best = 0;
	for (const candidate of DELIMITERS) {
		const count = counts.get(candidate) ?? 0;
		if (count > best) {
			best = count;
			delimiter = candidate;
		}
	}

	return delimiter;
};

export const parseImportAmount = (raw: string): number | null => {
	let text = toLatinDigits(raw).trim();
	if (!text) return null;

	let negative = false;
	if (/^\(.*\)$/.test(text)) {
		negative = true;
		text = text.slice(1, -1).trim();
	}

	text = text
		.replace(/(EGP|USD|EUR|GBP|SAR|AED|ج\.?\s?م|جنيه|£|\$|€|﷼)/gi, '')
		.replace(/[^\d.,+-]/g, '')
		.trim();

	if (!text) return null;

	if (text.startsWith('-')) {
		negative = true;
		text = text.slice(1);
	} else if (text.startsWith('+')) {
		text = text.slice(1);
	}

	const lastComma = text.lastIndexOf(',');
	const lastDot = text.lastIndexOf('.');

	if (lastComma >= 0 && lastDot >= 0) {
		if (lastComma > lastDot) {
			// 1.234,56 → decimal comma, dots are thousands separators
			text = text.replaceAll('.', '').replace(',', '.');
		} else {
			// 1,234.56 → comma is the thousands separator
			text = text.replaceAll(',', '');
		}
	} else if (lastComma >= 0) {
		const parts = text.split(',');
		if (parts.length === 2 && parts[1].length > 0 && parts[1].length <= 2) {
			text = `${parts[0]}.${parts[1]}`;
		} else {
			text = text.replaceAll(',', '');
		}
	}

	if (!/^\d*\.?\d+$/.test(text)) return null;

	const value = Number(text);
	if (!Number.isFinite(value)) return null;

	return negative ? -value : value;
};

export const parseImportDate = (raw: string, format: ImportDateFormat): string | null => {
	const text = toLatinDigits(raw).trim();
	if (!text) return null;

	const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ].*)?$/.exec(text);
	const trailingYearMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(text);

	let year: number;
	let month: number;
	let day: number;

	if (isoMatch) {
		year = Number(isoMatch[1]);
		month = Number(isoMatch[2]);
		day = Number(isoMatch[3]);
	} else if (trailingYearMatch && format === 'dmy') {
		day = Number(trailingYearMatch[1]);
		month = Number(trailingYearMatch[2]);
		year = Number(trailingYearMatch[3]);
	} else if (trailingYearMatch && format === 'mdy') {
		month = Number(trailingYearMatch[1]);
		day = Number(trailingYearMatch[2]);
		year = Number(trailingYearMatch[3]);
	} else {
		return null;
	}

	const iso = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
	return isValidDate(iso) ? iso : null;
};

export const parseImportType = (raw: string): ImportType | null | undefined => {
	const text = toLatinDigits(raw).trim().toLowerCase();
	if (!text) return undefined;
	if (INCOME_ALIASES.has(text)) return 'income';
	if (EXPENSE_ALIASES.has(text)) return 'expense';
	return null;
};

const normalizeCategory = (value: string): string => normalizeText(value) || 'General';

export function parseImportCsv(
	text: string,
	options: { dateFormat: ImportDateFormat }
): ImportParseResult {
	const cleaned = text.replace(/^\uFEFF/, '');
	if (!cleaned.trim()) {
		return { rows: [], invalid: [], totalRows: 0, fatal: 'empty_file' };
	}

	let matrix: string[][];
	try {
		matrix = parse(cleaned, {
			bom: true,
			skip_empty_lines: true,
			trim: true,
			relax_column_count: true,
			max_record_size: MAX_CSV_FIELD_LENGTH,
			delimiter: detectDelimiter(cleaned)
		});
	} catch {
		return { rows: [], invalid: [], totalRows: 0, fatal: 'invalid_file' };
	}

	if (matrix.length === 0) {
		return { rows: [], invalid: [], totalRows: 0, fatal: 'empty_file' };
	}

	const headers = matrix[0].map(normalizeHeader);
	const columnIndex: Partial<Record<ImportColumn, number>> = {};

	for (const [column, aliases] of Object.entries(COLUMN_ALIASES) as [ImportColumn, string[]][]) {
		const index = headers.findIndex((header) => aliases.includes(header));
		if (index >= 0) columnIndex[column] = index;
	}

	if (
		columnIndex.date === undefined ||
		columnIndex.title === undefined ||
		columnIndex.amount === undefined
	) {
		return { rows: [], invalid: [], totalRows: 0, fatal: 'missing_headers' };
	}

	const rows: ParsedImportRow[] = [];
	const invalid: InvalidImportRow[] = [];

	const getCell = (record: string[], column: ImportColumn): string => {
		const index = columnIndex[column];
		if (index === undefined) return '';
		return (record[index] ?? '').trim();
	};

	for (let recordIndex = 1; recordIndex < matrix.length; recordIndex += 1) {
		const record = matrix[recordIndex];
		const sourceRow = recordIndex + 1;

		const title = normalizeText(getCell(record, 'title'));
		const rawDate = getCell(record, 'date');
		const rawAmount = getCell(record, 'amount');

		if (!title) {
			invalid.push({ sourceRow, reason: 'missing_title' });
			continue;
		}
		if (title.length > MAX_TRANSACTION_TITLE_LENGTH) {
			invalid.push({ sourceRow, reason: 'invalid_title' });
			continue;
		}
		if (!rawDate) {
			invalid.push({ sourceRow, reason: 'missing_date' });
			continue;
		}

		const date = parseImportDate(rawDate, options.dateFormat);
		if (!date) {
			invalid.push({ sourceRow, reason: 'invalid_date' });
			continue;
		}

		const signedAmount = parseImportAmount(rawAmount);
		if (signedAmount === null) {
			invalid.push({ sourceRow, reason: 'invalid_amount' });
			continue;
		}

		const amount = Math.round(Math.abs(signedAmount) * 100) / 100;
		if (amount <= 0 || amount > MAX_FINANCIAL_AMOUNT) {
			invalid.push({ sourceRow, reason: 'invalid_amount' });
			continue;
		}

		const explicitType = parseImportType(getCell(record, 'type'));
		if (explicitType === null) {
			invalid.push({ sourceRow, reason: 'invalid_type' });
			continue;
		}

		const category = normalizeCategory(getCell(record, 'category'));
		if (category.length > MAX_CATEGORY_LENGTH) {
			invalid.push({ sourceRow, reason: 'invalid_category' });
			continue;
		}

		rows.push({
			sourceRow,
			date,
			title,
			category,
			amount,
			type: explicitType ?? (signedAmount < 0 ? 'expense' : 'income')
		});
	}

	return { rows, invalid, totalRows: matrix.length - 1, fatal: null };
}
