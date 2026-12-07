import { db } from '#lib/server/db/index.js';
import { transactions } from '#lib/server/db/schema.js';
import { redirect, type RequestHandler } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';

const csvCell = (value: string | number): string => {
	let text = String(value);
	if (/^[\t\r\n ]*[=+\-@]/.test(text)) text = `'${text}`;
	return `"${text.replaceAll('"', '""')}"`;
};

export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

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
		.orderBy(desc(transactions.date), desc(transactions.id));

	const csv = [
		['Date', 'Type', 'Title', 'Category', 'Amount'].map(csvCell).join(','),
		...rows.map((row) =>
			[row.date, row.type, row.title, row.category, row.amount].map(csvCell).join(',')
		)
	].join('\r\n');
	const today = new Date().toISOString().slice(0, 10);

	return new Response(`\uFEFF${csv}`, {
		headers: {
			'Content-Type': 'text/csv; charset=utf-8',
			'Content-Disposition': `attachment; filename="qirshly-transactions-${today}.csv"`,
			'Cache-Control': 'private, no-store'
		}
	});
};
