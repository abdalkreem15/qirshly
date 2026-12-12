BEGIN;

-- Receipts live in PostgreSQL because the app does not use a separate object
-- store. Keep the payload out of the transactions table so normal dashboard
-- and report queries never load image bytes.
CREATE TABLE IF NOT EXISTS transaction_receipts (
	transaction_id uuid PRIMARY KEY REFERENCES transactions(id) ON DELETE CASCADE,
	user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	mime_type text NOT NULL,
	file_name text NOT NULL,
	byte_size integer NOT NULL,
	data text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT transaction_receipts_byte_size_range CHECK (byte_size > 0 AND byte_size <= 1048576),
	CONSTRAINT transaction_receipts_mime_type_valid CHECK (
		mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
	)
);

CREATE INDEX IF NOT EXISTS transaction_receipts_user_id_idx
	ON transaction_receipts (user_id);

COMMIT;
