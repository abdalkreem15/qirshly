BEGIN;

-- Per-user IANA timezone for "today", base-income posting, recurring due
-- dates, and reports. Existing accounts keep the app's old effective locale.
ALTER TABLE users
	ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Africa/Cairo';

DO $$
BEGIN
	IF NOT EXISTS (
		SELECT 1 FROM pg_constraint WHERE conname = 'users_timezone_length'
	) THEN
		ALTER TABLE users
			ADD CONSTRAINT users_timezone_length
			CHECK (char_length(timezone) BETWEEN 1 AND 64);
	END IF;
END $$;

COMMIT;
