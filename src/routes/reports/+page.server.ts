import { redirect, type ServerLoad } from '@sveltejs/kit';
import { desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.js';
import { transactions, type Transaction } from '#lib/server/db/schema.js';

type ReportPeriod = 'month' | 'year';

interface CategoryTotal {
	category: string;
	amount: number;
}

interface TrendPoint {
	key: string;
	label: string;
	income: number;
	expense: number;
}

const pad = (value: number) => String(value).padStart(2, '0');

const getCurrentMonth = () => {
	const now = new Date();
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
};

const getCurrentYear = () => String(new Date().getFullYear());

const isValidMonth = (value: string) =>
	/^\d{4}-(0[1-9]|1[0-2])$/.test(value);

const isValidYear = (value: string) => /^\d{4}$/.test(value);

const monthLabel = (monthKey: string) =>
	new Intl.DateTimeFormat('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(
		new Date(`${monthKey}-01T00:00:00Z`)
	);

const getTrendStart = (period: ReportPeriod, month: string) => {
	if (period === 'year') return `${month.slice(0, 4)}-01`;

	const [year, monthNumber] = month.split('-').map(Number);
	const start = new Date(Date.UTC(year, monthNumber - 12, 1));
	return `${start.getUTCFullYear()}-${pad(start.getUTCMonth() + 1)}`;
};

const buildMonthKeys = (startKey: string) => {
	const [year, monthNumber] = startKey.split('-').map(Number);
	return Array.from({ length: 12 }, (_, index) => {
		const date = new Date(Date.UTC(year, monthNumber - 1 + index, 1));
		return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
	});
};

const summarize = (items: Transaction[]) => {
	let income = 0;
	let expense = 0;

	for (const item of items) {
		if (item.type === 'income') income += item.amount;
		else expense += item.amount;
	}

	return { income, expense, net: income - expense };
};

export const load: ServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		// eslint-disable-next-line @typescript-eslint/only-throw-error
		throw redirect(303, '/sign-in');
	}

	const rawPeriod = url.searchParams.get('period');
	const period: ReportPeriod = rawPeriod === 'year' ? 'year' : 'month';
	const requestedMonth = url.searchParams.get('month') ?? getCurrentMonth();
	const requestedYear = url.searchParams.get('year') ?? getCurrentYear();
	const month = isValidMonth(requestedMonth) ? requestedMonth : getCurrentMonth();
	const year = isValidYear(requestedYear) ? requestedYear : getCurrentYear();
	const reportKey = period === 'month' ? month : year;

	const allTransactions = await db
		.select()
		.from(transactions)
		.where(eq(transactions.userId, locals.user.id))
		.orderBy(desc(transactions.date), desc(transactions.id));

	const filteredTransactions =
		period === 'month'
			? allTransactions.filter((item) => item.date.startsWith(`${month}-`))
			: allTransactions.filter((item) => item.date.startsWith(`${year}-`));

	const summary = summarize(filteredTransactions);

	const categoryMap = new Map<string, number>();
	for (const item of filteredTransactions) {
		if (item.type === 'expense') {
			const category = item.category || 'General';
			categoryMap.set(category, (categoryMap.get(category) ?? 0) + item.amount);
		}
	}

	const categories: CategoryTotal[] = Array.from(categoryMap, ([category, amount]) => ({
		category,
		amount
	}))
		.sort((a, b) => b.amount - a.amount)
		.slice(0, 8);

	const trendStart = getTrendStart(period, reportKey);
	const trend: TrendPoint[] = buildMonthKeys(trendStart).map((key) => {
		const items = allTransactions.filter((item) => item.date.startsWith(`${key}-`));
		const totals = summarize(items);
		return {
			key,
			label: monthLabel(key),
			income: totals.income,
			expense: totals.expense
		};
	});

	return {
		period,
		reportKey,
		month,
		year,
		summary,
		categories,
		trend,
		transactions: filteredTransactions
	};
};
