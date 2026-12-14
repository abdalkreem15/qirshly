import {
	BASE_INCOME_CATEGORY,
	BASE_INCOME_TITLE,
	getBaseIncomePostDate,
	isBaseIncomeDue
} from '#lib/base-income.js';
import { DEFAULT_TIME_ZONE, getDateStringInTimeZone } from '#lib/date.js';
import { db } from '#lib/server/db/index.js';
import { baseIncomePostings, users } from '#lib/server/db/schema.js';
import { MAX_TRANSACTIONS_PER_USER } from '#lib/server/input-validation.js';
import { gt, sql } from 'drizzle-orm';

interface BaseIncomeSettings {
	userId: string;
	baseIncome: number;
	monthlyIncomeDay: number;
}

const getCurrentMonth = (today: string) => today.slice(0, 7);

/** Marks a month as handled without creating a transaction. */
export const markBaseIncomeMonthPosted = async (userId: string, month: string): Promise<void> => {
	await db.insert(baseIncomePostings).values({ userId, month }).onConflictDoNothing();
};

/**
 * Marks the current month as handled when its payday has already passed. Used
 * when base income is first enabled so a previous payday is not posted
 * retroactively; the user can add that income manually if they need it.
 */
export const markBaseIncomePostedIfPassed = async (
	{ userId, baseIncome, monthlyIncomeDay }: BaseIncomeSettings,
	timeZone: string = DEFAULT_TIME_ZONE
): Promise<void> => {
	if (baseIncome <= 0) return;

	const today = getDateStringInTimeZone(timeZone);
	const month = getCurrentMonth(today);
	if (getBaseIncomePostDate(month, monthlyIncomeDay) < today) {
		await markBaseIncomeMonthPosted(userId, month);
	}
};

/**
 * Posts this month's base income once the payday has arrived. A late visit
 * still posts it, dated on the payday. The ledger insert and transaction insert
 * share one statement, so concurrent requests can never create two copies.
 * Deleting the resulting transaction does not make it reappear, because the
 * ledger row remains.
 *
 * This is a fallback for the scheduled job, which posts income for all users
 * whether or not they sign in.
 */
export const ensureBaseIncomePosted = async (
	{ userId, baseIncome, monthlyIncomeDay }: BaseIncomeSettings,
	timeZone: string = DEFAULT_TIME_ZONE
): Promise<void> => {
	if (baseIncome <= 0) return;

	const today = getDateStringInTimeZone(timeZone);
	const month = getCurrentMonth(today);
	if (!isBaseIncomeDue(month, monthlyIncomeDay, today)) return;

	const postDate = getBaseIncomePostDate(month, monthlyIncomeDay);

	await db.execute(sql`
		WITH claimed AS (
			INSERT INTO base_income_postings (user_id, month)
			SELECT ${userId}, ${month}
			WHERE (
				SELECT count(*) FROM transactions WHERE user_id = ${userId}
			) < ${MAX_TRANSACTIONS_PER_USER}
			ON CONFLICT (user_id, month) DO NOTHING
			RETURNING user_id
		),
		inserted AS (
			INSERT INTO transactions (user_id, title, amount, type, category, date)
			SELECT ${userId}, ${BASE_INCOME_TITLE}, ${baseIncome}, 'income', ${BASE_INCOME_CATEGORY}, ${postDate}
			FROM claimed
			RETURNING id
		)
		SELECT id FROM inserted
	`);
};

/**
 * Posts base income for every user whose current month is due. Used by the
 * daily cron endpoint, so income is recorded even when the user never opens
 * the app. A missed run is caught up on the next day, still dated on the
 * payday. Returns the number of transactions created.
 */
const postBaseIncomeForTimeZone = async (today: string, timeZone: string): Promise<number> => {
	const result = await db.execute(sql`
		WITH params AS (
			SELECT ${today}::date AS day
		),
		eligible AS (
			SELECT
				users.id,
				users.base_income,
				to_char(params.day, 'YYYY-MM') AS month,
				make_date(
					EXTRACT(YEAR FROM params.day)::int,
					EXTRACT(MONTH FROM params.day)::int,
					LEAST(
						users.monthly_income_day,
						EXTRACT(DAY FROM date_trunc('month', params.day) + interval '1 month - 1 day')::int
					)
				) AS post_date
			FROM users, params
			WHERE users.base_income > 0
				AND users.timezone = ${timeZone}
				AND LEAST(
					users.monthly_income_day,
					EXTRACT(DAY FROM date_trunc('month', params.day) + interval '1 month - 1 day')::int
				) <= EXTRACT(DAY FROM params.day)::int
				AND NOT EXISTS (
					SELECT 1 FROM base_income_postings
					WHERE base_income_postings.user_id = users.id
						AND base_income_postings.month = to_char(params.day, 'YYYY-MM')
				)
				AND (
					SELECT count(*) FROM transactions
					WHERE transactions.user_id = users.id
				) < ${MAX_TRANSACTIONS_PER_USER}
		),
		claimed AS (
			INSERT INTO base_income_postings (user_id, month)
			SELECT id, month FROM eligible
			ON CONFLICT (user_id, month) DO NOTHING
			RETURNING user_id
		),
		inserted AS (
			INSERT INTO transactions (user_id, title, amount, type, category, date)
			SELECT claimed.user_id, ${BASE_INCOME_TITLE}, eligible.base_income, 'income', ${BASE_INCOME_CATEGORY}, eligible.post_date
			FROM claimed
			JOIN eligible ON eligible.id = claimed.user_id
			RETURNING id
		)
		SELECT count(*)::int AS posted FROM inserted
	`);

	return Number(result.rows[0]?.posted ?? 0);
};

/**
 * Runs the posting for each distinct user timezone, using that zone's calendar
 * date. Timezones are few, so a small loop is simpler and safer than trying to
 * evaluate per-user dates inside one set-based statement.
 */
export const postBaseIncomeForAllUsers = async (): Promise<number> => {
	const timeZones = await db
		.selectDistinct({ timezone: users.timezone })
		.from(users)
		.where(gt(users.baseIncome, 0));

	let posted = 0;
	for (const { timezone } of timeZones) {
		const timeZone = timezone || DEFAULT_TIME_ZONE;
		posted += await postBaseIncomeForTimeZone(getDateStringInTimeZone(timeZone), timeZone);
	}

	return posted;
};
