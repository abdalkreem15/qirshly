BEGIN;

-- Money columns: real -> numeric(12,2) to avoid floating-point drift.
ALTER TABLE users
	ALTER COLUMN base_income TYPE numeric(12, 2) USING base_income::numeric(12, 2);
ALTER TABLE transactions
	ALTER COLUMN amount TYPE numeric(12, 2) USING amount::numeric(12, 2);
ALTER TABLE savings_goals
	ALTER COLUMN target_amount TYPE numeric(12, 2) USING target_amount::numeric(12, 2);
ALTER TABLE savings_goals
	ALTER COLUMN saved_amount TYPE numeric(12, 2) USING saved_amount::numeric(12, 2);
ALTER TABLE budgets
	ALTER COLUMN monthly_limit TYPE numeric(12, 2) USING monthly_limit::numeric(12, 2);
ALTER TABLE recurring_transactions
	ALTER COLUMN amount TYPE numeric(12, 2) USING amount::numeric(12, 2);

-- Emails are stored lower-cased so uniqueness is effectively case-insensitive.
UPDATE users SET email = lower(email) WHERE email <> lower(email);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users ((lower(email)));

-- Missing indexes used by reports/dashboard queries.
CREATE INDEX IF NOT EXISTS transactions_user_date_idx ON transactions (user_id, date);
CREATE INDEX IF NOT EXISTS savings_goals_user_id_idx ON savings_goals (user_id);

-- Invariants. NOT VALID skips pre-existing rows but still enforces new writes.
ALTER TABLE users
	ADD CONSTRAINT users_base_income_nonnegative CHECK (base_income >= 0) NOT VALID;
ALTER TABLE users
	ADD CONSTRAINT users_monthly_income_day_range CHECK (monthly_income_day BETWEEN 1 AND 31) NOT VALID;

ALTER TABLE transactions
	ADD CONSTRAINT transactions_amount_positive
	CHECK (amount > 0 AND amount <= 1000000000) NOT VALID;
ALTER TABLE transactions
	ADD CONSTRAINT transactions_type_valid
	CHECK (type IN ('income', 'expense')) NOT VALID;

ALTER TABLE savings_goals
	ADD CONSTRAINT savings_goals_target_positive CHECK (target_amount > 0) NOT VALID;
ALTER TABLE savings_goals
	ADD CONSTRAINT savings_goals_saved_nonnegative CHECK (saved_amount >= 0) NOT VALID;
ALTER TABLE savings_goals
	ADD CONSTRAINT savings_goals_saved_within_target
	CHECK (saved_amount <= target_amount) NOT VALID;

ALTER TABLE budgets
	ADD CONSTRAINT budgets_monthly_limit_positive CHECK (monthly_limit > 0) NOT VALID;

ALTER TABLE recurring_transactions
	ADD CONSTRAINT recurring_transactions_amount_positive
	CHECK (amount > 0 AND amount <= 1000000000) NOT VALID;
ALTER TABLE recurring_transactions
	ADD CONSTRAINT recurring_transactions_type_valid
	CHECK (type IN ('income', 'expense')) NOT VALID;
ALTER TABLE recurring_transactions
	ADD CONSTRAINT recurring_transactions_frequency_valid
	CHECK (frequency IN ('weekly', 'monthly', 'yearly')) NOT VALID;

COMMIT;
