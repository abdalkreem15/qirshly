import { db } from '#lib/server/db/index.js';
import { transactions } from '#lib/server/db/schema.js';
import { isLocale, translate } from '#lib/i18n.js';
import { getDateStringInTimeZone } from '#lib/date.js';
import { MAX_EXPORT_ROWS } from '#lib/server/input-validation.js';
import { redirect, type RequestHandler } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';

const csvCell = (value: string | number): string => {
	let text = String(value);
	if (/^[\t\r\n ]*[=+\-@]/.test(text)) text = `'${text}`;
	return `"${text.replaceAll('"', '""')}"`;
};

export const GET: RequestHandler = async ({ locals, url }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	const requestedLocale = url.searchParams.get('lang');
	const locale = isLocale(requestedLocale) ? requestedLocale : 'en';

	const rows = await db
		.select({
			date: transactions.date,
			type: transactions.type,
			title: transactions.title,
			category: transactions.category,
			amount: transactions.amount
		})
		.from(transactions)
		.where(eq(transactions.userId, locals.user.id))
		.orderBy(desc(transactions.date), desc(transactions.id))
		.limit(MAX_EXPORT_ROWS);

	const csv = [
		['Date', 'Type', 'Title', 'Category', 'Amount']
			.map((header) => csvCell(translate(locale, header)))
			.join(','),
		...rows.map((row) =>
			[
				row.date,
				translate(locale, row.type === 'income' ? 'Income' : 'Expense'),
				row.title,
				row.category,
				row.amount
			]
				.map(csvCell)
				.join(',')
		)
	].join('\r\n');
	const today = getDateStringInTimeZone(locals.user.timezone);

	return new Response(`\uFEFF${csv}`, {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="qirshly-transactions-${today}.csv"`,
			'Cache-Control': 'private, no-store'
		}
	});
};
