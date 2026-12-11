BEGIN;

-- The application compares names and emails case-insensitively, so enforce
-- those uniqueness rules in PostgreSQL too. Migration 0003 already created
-- users_email_lower_idx; this migration repairs it if a schema push removed
-- it and adds the equivalent index for names.
DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM users
		GROUP BY lower(name)
		HAVING count(*) > 1
	) THEN
		RAISE EXCEPTION 'Cannot create users_name_lower_idx: names that differ only by case already exist. Resolve them first.';
	END IF;

	IF EXISTS (
		SELECT 1
		FROM users
		GROUP BY lower(email)
		HAVING count(*) > 1
	) THEN
		RAISE EXCEPTION 'Cannot create users_email_lower_idx: emails that differ only by case already exist. Resolve them first.';
	END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON users ((lower(email)));
CREATE UNIQUE INDEX IF NOT EXISTS users_name_lower_idx ON users ((lower(name)));

COMMIT;
