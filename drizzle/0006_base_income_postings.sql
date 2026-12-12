BEGIN;

-- One row per user and calendar month. This is an idempotency ledger so each
-- month's base income is posted at most once, even when the scheduled job and
-- an in-app visit race with each other.
CREATE TABLE IF NOT EXISTS base_income_postings (
	user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	month text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	PRIMARY KEY (user_id, month),
	CONSTRAINT base_income_postings_month_format CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$')
);

-- The feature starts with the next payday. For existing users whose current
-- month's payday has already passed, mark this month as handled so their first
-- automatic run does not add income they likely recorded manually. A payday
-- that is today stays unmarked and will be posted normally.
INSERT INTO base_income_postings (user_id, month)
SELECT id, to_char(now(), 'YYYY-MM')
FROM users
WHERE base_income > 0
	AND LEAST(
		monthly_income_day,
		EXTRACT(DAY FROM (date_trunc('month', now()) + interval '1 month - 1 day'))::int
	) < EXTRACT(DAY FROM now())::int
ON CONFLICT DO NOTHING;

COMMIT;
