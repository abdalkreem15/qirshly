BEGIN;

-- Private contact-message images live in PostgreSQL alongside the message.
-- There is deliberately no user_id foreign key: deleting an account nulls the
-- message's user_id but keeps the message and its attachment intact.
CREATE TABLE IF NOT EXISTS contact_message_attachments (
	contact_message_id uuid PRIMARY KEY
		REFERENCES contact_messages(id) ON DELETE CASCADE,
	mime_type text NOT NULL,
	byte_size integer NOT NULL,
	data text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT contact_message_attachments_byte_size_range CHECK (
		byte_size > 0 AND byte_size <= 5242880
	),
	CONSTRAINT contact_message_attachments_mime_type_valid CHECK (
		mime_type IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
	),
	CONSTRAINT contact_message_attachments_data_not_empty CHECK (data <> '')
);

-- Temporary chunk staging lets browsers upload 5 MB images in requests that
-- stay below serverless request-body caps.
CREATE TABLE IF NOT EXISTS contact_upload_sessions (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	token_hash text NOT NULL UNIQUE,
	expected_size integer NOT NULL,
	chunk_count integer NOT NULL,
	declared_mime text,
	sealed boolean NOT NULL DEFAULT false,
	expires_at timestamptz NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	CONSTRAINT contact_upload_sessions_token_hash_length CHECK (
		char_length(token_hash) BETWEEN 32 AND 128
	),
	CONSTRAINT contact_upload_sessions_expected_size_range CHECK (
		expected_size > 0 AND expected_size <= 5242880
	),
	CONSTRAINT contact_upload_sessions_chunk_count_range CHECK (
		chunk_count > 0 AND chunk_count <= 7
	),
	CONSTRAINT contact_upload_sessions_declared_mime_valid CHECK (
		declared_mime IS NULL
		OR declared_mime IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
	)
);

CREATE INDEX IF NOT EXISTS contact_upload_sessions_expires_at_idx
	ON contact_upload_sessions (expires_at);

CREATE TABLE IF NOT EXISTS contact_upload_chunks (
	session_id uuid NOT NULL
		REFERENCES contact_upload_sessions(id) ON DELETE CASCADE,
	chunk_index integer NOT NULL,
	byte_length integer NOT NULL,
	data text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	PRIMARY KEY (session_id, chunk_index),
	CONSTRAINT contact_upload_chunks_index_nonnegative CHECK (chunk_index >= 0),
	CONSTRAINT contact_upload_chunks_byte_length_positive CHECK (
		byte_length > 0 AND byte_length <= 786432
	),
	CONSTRAINT contact_upload_chunks_data_not_empty CHECK (data <> '')
);

-- Starts an upload session under its own per-IP allowance. Session starts do
-- not consume the contact-message allowance, and rejected requests consume
-- nothing. Expired staged uploads are removed before counting.
DROP FUNCTION IF EXISTS create_contact_upload_session(
	text, integer, integer, timestamptz, text, integer, integer
);
DROP FUNCTION IF EXISTS create_contact_upload_session(
	text, integer, integer, timestamptz, text, text, integer, integer
);

CREATE FUNCTION create_contact_upload_session(
	p_token_hash text,
	p_expected_size integer,
	p_chunk_count integer,
	p_expires_at timestamptz,
	p_declared_mime text,
	p_ip_key text,
	p_limit integer,
	p_window_seconds integer
)
RETURNS TABLE (outcome text, retry_after_seconds integer)
LANGUAGE plpgsql
AS $$
DECLARE
	v_now timestamptz := clock_timestamp();
	v_attempts integer := 0;
	v_started timestamptz;
	v_reset boolean := true;
	v_retry integer := 0;
BEGIN
	IF p_token_hash IS NULL OR char_length(p_token_hash) < 32 THEN
		RAISE EXCEPTION 'An upload token hash is required.';
	END IF;
	IF p_expected_size < 1 OR p_expected_size > 5242880 THEN
		RAISE EXCEPTION 'Invalid contact upload size.';
	END IF;
	IF p_chunk_count < 1 OR p_chunk_count > 7 THEN
		RAISE EXCEPTION 'Invalid contact upload chunk count.';
	END IF;
	IF p_expires_at <= v_now THEN
		RAISE EXCEPTION 'Contact upload expiry must be in the future.';
	END IF;
	IF p_declared_mime IS NOT NULL
		AND p_declared_mime NOT IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
	THEN
		RAISE EXCEPTION 'Invalid contact upload MIME type.';
	END IF;
	IF p_ip_key IS NULL OR btrim(p_ip_key) = '' THEN
		RAISE EXCEPTION 'An upload rate-limit key is required.';
	END IF;
	IF p_limit < 1 OR p_window_seconds < 1 THEN
		RAISE EXCEPTION 'Invalid upload rate limit configuration.';
	END IF;

	PERFORM pg_advisory_xact_lock(hashtextextended(p_ip_key, 0));

	DELETE FROM contact_upload_sessions
	WHERE id IN (
		SELECT id
		FROM contact_upload_sessions
		WHERE expires_at <= v_now
		FOR UPDATE SKIP LOCKED
	);
	DELETE FROM auth_rate_limits
	WHERE window_started_at < v_now - interval '2 days';

	SELECT attempts, window_started_at
	INTO v_attempts, v_started
	FROM auth_rate_limits
	WHERE key = p_ip_key;

	IF FOUND THEN
		v_reset := v_started <= v_now - make_interval(secs => p_window_seconds);
	ELSE
		v_reset := true;
	END IF;

	IF NOT v_reset AND v_attempts >= p_limit THEN
		v_retry := GREATEST(
			1,
			CEIL(
				EXTRACT(
					EPOCH FROM (v_started + make_interval(secs => p_window_seconds) - v_now)
				)
			)
		)::integer;
		RETURN QUERY SELECT 'rate_limited'::text, v_retry;
		RETURN;
	END IF;

	INSERT INTO auth_rate_limits (key, window_started_at, attempts)
	VALUES (p_ip_key, v_now, 1)
	ON CONFLICT (key) DO UPDATE
	SET
		window_started_at = CASE
			WHEN auth_rate_limits.window_started_at
				<= v_now - make_interval(secs => p_window_seconds)
			THEN v_now
			ELSE auth_rate_limits.window_started_at
		END,
		attempts = CASE
			WHEN auth_rate_limits.window_started_at
				<= v_now - make_interval(secs => p_window_seconds)
			THEN 1
			ELSE auth_rate_limits.attempts + 1
		END;

	INSERT INTO contact_upload_sessions (
		token_hash,
		expected_size,
		chunk_count,
		declared_mime,
		expires_at
	)
	VALUES (
		p_token_hash,
		p_expected_size,
		p_chunk_count,
		p_declared_mime,
		p_expires_at
	);

	RETURN QUERY SELECT 'accepted'::text, NULL::integer;
END;
$$;

-- Stores one indexed chunk. Sequential upload, rejection of duplicate or
-- out-of-order chunks, and automatic sealing after the final chunk are
-- serialized by the session row lock.
DROP FUNCTION IF EXISTS store_contact_upload_chunk(text, integer, integer, text);

CREATE FUNCTION store_contact_upload_chunk(
	p_token_hash text,
	p_chunk_index integer,
	p_byte_length integer,
	p_data text
)
RETURNS TABLE (outcome text, sealed boolean)
LANGUAGE plpgsql
AS $$
DECLARE
	v_session_id uuid;
	v_expected_size integer;
	v_chunk_count integer;
	v_sealed boolean;
	v_expires_at timestamptz;
	v_expected_bytes integer;
	v_existing_length integer;
	v_existing_data text;
	v_uploaded integer;
BEGIN
	IF p_chunk_index IS NULL OR p_chunk_index < 0 THEN
		RETURN QUERY SELECT 'invalid_chunk'::text, false;
		RETURN;
	END IF;
	IF p_byte_length IS NULL OR p_byte_length < 1 OR p_byte_length > 786432 THEN
		RETURN QUERY SELECT 'invalid_chunk'::text, false;
		RETURN;
	END IF;
	IF p_data IS NULL OR p_data = '' THEN
		RETURN QUERY SELECT 'invalid_chunk'::text, false;
		RETURN;
	END IF;

	SELECT s.id, s.expected_size, s.chunk_count, s.sealed, s.expires_at
	INTO v_session_id, v_expected_size, v_chunk_count, v_sealed, v_expires_at
	FROM contact_upload_sessions AS s
	WHERE s.token_hash = p_token_hash
	FOR UPDATE;

	IF NOT FOUND THEN
		RETURN QUERY SELECT 'invalid_token'::text, false;
		RETURN;
	END IF;

	IF v_expires_at <= clock_timestamp() THEN
		DELETE FROM contact_upload_sessions WHERE id = v_session_id;
		RETURN QUERY SELECT 'expired'::text, false;
		RETURN;
	END IF;

	IF p_chunk_index >= v_chunk_count THEN
		RETURN QUERY SELECT 'invalid_chunk'::text, false;
		RETURN;
	END IF;

	v_expected_bytes := LEAST(786432, v_expected_size - (p_chunk_index * 786432));
	IF p_byte_length <> v_expected_bytes THEN
		RETURN QUERY SELECT 'invalid_chunk'::text, false;
		RETURN;
	END IF;

	IF v_sealed THEN
		RETURN QUERY SELECT 'conflict'::text, true;
		RETURN;
	END IF;

	SELECT byte_length, data
	INTO v_existing_length, v_existing_data
	FROM contact_upload_chunks
	WHERE session_id = v_session_id AND chunk_index = p_chunk_index;

	IF FOUND THEN
		-- Duplicate chunks are rejected, including retries of identical bytes.
		RETURN QUERY SELECT 'conflict'::text, false;
		RETURN;
	END IF;

	SELECT count(*)::integer INTO v_uploaded
	FROM contact_upload_chunks
	WHERE session_id = v_session_id;

	IF p_chunk_index <> v_uploaded THEN
		RETURN QUERY SELECT 'out_of_order'::text, false;
		RETURN;
	END IF;

	INSERT INTO contact_upload_chunks (
		session_id,
		chunk_index,
		byte_length,
		data
	)
	VALUES (v_session_id, p_chunk_index, p_byte_length, p_data);

	v_uploaded := v_uploaded + 1;
	IF v_uploaded = v_chunk_count THEN
		v_sealed := true;
		UPDATE contact_upload_sessions AS s
		SET sealed = true
		WHERE s.id = v_session_id;
	END IF;

	RETURN QUERY SELECT 'ok'::text, v_sealed;
END;
$$;

DROP FUNCTION IF EXISTS submit_contact_message(
	text, text, text, uuid, text, text, integer, integer, integer, integer, boolean
);

DROP FUNCTION IF EXISTS submit_contact_message(
	text, text, text, uuid, text, text, integer, integer, integer, integer, boolean,
	text, integer, text, text
);

CREATE FUNCTION submit_contact_message(
	p_category text,
	p_message text,
	p_reply_email text,
	p_user_id uuid,
	p_ip_key text,
	p_account_key text,
	p_ip_limit integer,
	p_ip_window_seconds integer,
	p_account_limit integer,
	p_account_window_seconds integer,
	p_notification_pending boolean,
	p_attachment_mime text,
	p_attachment_byte_size integer,
	p_attachment_data text,
	p_upload_token_hash text
)
RETURNS TABLE (outcome text, message_id uuid, retry_after_seconds integer)
LANGUAGE plpgsql
AS $$
DECLARE
	v_now timestamptz := clock_timestamp();
	v_keys text[];
	v_key text;
	v_ip_attempts integer := 0;
	v_ip_started timestamptz;
	v_ip_reset boolean := true;
	v_account_attempts integer := 0;
	v_account_started timestamptz;
	v_account_reset boolean := true;
	v_ip_retry integer := 0;
	v_account_retry integer := 0;
	v_message_id uuid;
	v_upload_session_id uuid;
	v_upload_expected_size integer;
	v_upload_chunk_count integer;
	v_upload_sealed boolean;
	v_upload_expires_at timestamptz;
	v_upload_count integer;
	v_upload_bytes bigint;
	v_upload_data text;
	v_upload_declared_mime text;
	v_attachment_mime text := p_attachment_mime;
	v_attachment_size integer := p_attachment_byte_size;
	v_attachment_data text := p_attachment_data;
BEGIN
	IF p_ip_key IS NULL OR btrim(p_ip_key) = '' THEN
		RAISE EXCEPTION 'A contact IP rate-limit key is required.';
	END IF;
	IF p_ip_limit < 1 OR p_ip_window_seconds < 1 THEN
		RAISE EXCEPTION 'Invalid contact IP rate limit configuration.';
	END IF;
	IF p_account_key IS NOT NULL AND (p_account_limit < 1 OR p_account_window_seconds < 1) THEN
		RAISE EXCEPTION 'Invalid contact account rate limit configuration.';
	END IF;

	IF p_upload_token_hash IS NOT NULL THEN
		IF p_attachment_data IS NOT NULL
			OR p_attachment_mime IS NULL
			OR p_attachment_byte_size IS NULL
			OR p_attachment_mime NOT IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
			OR p_attachment_byte_size < 1
			OR p_attachment_byte_size > 5242880
		THEN
			RAISE EXCEPTION 'Invalid staged contact attachment.';
		END IF;
	ELSIF p_attachment_mime IS NOT NULL
		OR p_attachment_byte_size IS NOT NULL
		OR p_attachment_data IS NOT NULL
	THEN
		IF p_attachment_mime IS NULL
			OR p_attachment_byte_size IS NULL
			OR p_attachment_data IS NULL
			OR p_attachment_data = ''
			OR p_attachment_mime NOT IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')
			OR p_attachment_byte_size < 1
			OR p_attachment_byte_size > 5242880
		THEN
			RAISE EXCEPTION 'Invalid contact attachment.';
		END IF;
	END IF;

	v_keys := ARRAY[p_ip_key];
	IF p_account_key IS NOT NULL THEN
		v_keys := array_append(v_keys, p_account_key);
	END IF;

	SELECT array_agg(ordered_key ORDER BY ordered_key)
	INTO v_keys
	FROM unnest(v_keys) AS ordered_key;

	FOREACH v_key IN ARRAY v_keys LOOP
		PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 0));
	END LOOP;

	DELETE FROM auth_rate_limits
	WHERE window_started_at < v_now - interval '2 days';

	-- Resolve and validate a staged upload before consuming any message
	-- allowance. Invalid or expired uploads therefore consume nothing.
	IF p_upload_token_hash IS NOT NULL THEN
		SELECT id, expected_size, chunk_count, sealed, expires_at, declared_mime
		INTO v_upload_session_id, v_upload_expected_size, v_upload_chunk_count,
			v_upload_sealed, v_upload_expires_at, v_upload_declared_mime
		FROM contact_upload_sessions
		WHERE token_hash = p_upload_token_hash
		FOR UPDATE;

		IF NOT FOUND OR NOT v_upload_sealed
			OR v_upload_expires_at <= clock_timestamp()
			OR v_upload_expected_size <> p_attachment_byte_size
		THEN
			RETURN QUERY SELECT 'upload_expired'::text, NULL::uuid, NULL::integer;
			RETURN;
		END IF;

		IF v_upload_declared_mime IS NOT NULL
			AND v_upload_declared_mime <> p_attachment_mime
		THEN
			RETURN QUERY SELECT 'upload_invalid'::text, NULL::uuid, NULL::integer;
			RETURN;
		END IF;

		SELECT
			count(*)::integer,
			COALESCE(sum(byte_length), 0)::bigint,
			COALESCE(string_agg(data, '' ORDER BY chunk_index), '')
		INTO v_upload_count, v_upload_bytes, v_upload_data
		FROM contact_upload_chunks
		WHERE session_id = v_upload_session_id;

		IF v_upload_count <> v_upload_chunk_count
			OR v_upload_bytes <> p_attachment_byte_size
			OR v_upload_data = ''
		THEN
			RETURN QUERY SELECT 'upload_invalid'::text, NULL::uuid, NULL::integer;
			RETURN;
		END IF;

		v_attachment_data := v_upload_data;
	END IF;

	SELECT attempts, window_started_at
	INTO v_ip_attempts, v_ip_started
	FROM auth_rate_limits
	WHERE key = p_ip_key;

	IF FOUND THEN
		v_ip_reset := v_ip_started <= v_now - make_interval(secs => p_ip_window_seconds);
	ELSE
		v_ip_reset := true;
	END IF;

	IF NOT v_ip_reset AND v_ip_attempts >= p_ip_limit THEN
		v_ip_retry := GREATEST(
			1,
			CEIL(
				EXTRACT(
					EPOCH FROM (
						v_ip_started + make_interval(secs => p_ip_window_seconds) - v_now
					)
				)
			)
		)::integer;
	END IF;

	IF p_account_key IS NOT NULL THEN
		SELECT attempts, window_started_at
		INTO v_account_attempts, v_account_started
		FROM auth_rate_limits
		WHERE key = p_account_key;

		IF FOUND THEN
			v_account_reset :=
				v_account_started <= v_now - make_interval(secs => p_account_window_seconds);
		ELSE
			v_account_reset := true;
		END IF;

		IF NOT v_account_reset AND v_account_attempts >= p_account_limit THEN
			v_account_retry := GREATEST(
				1,
				CEIL(
					EXTRACT(
						EPOCH FROM (
							v_account_started
							+ make_interval(secs => p_account_window_seconds)
							- v_now
						)
					)
				)
			)::integer;
		END IF;
	END IF;

	IF v_ip_retry > 0 OR v_account_retry > 0 THEN
		RETURN QUERY
		SELECT 'rate_limited'::text, NULL::uuid, GREATEST(v_ip_retry, v_account_retry);
		RETURN;
	END IF;

	INSERT INTO auth_rate_limits (key, window_started_at, attempts)
	VALUES (p_ip_key, v_now, 1)
	ON CONFLICT (key) DO UPDATE
	SET
		window_started_at = CASE
			WHEN auth_rate_limits.window_started_at
				<= v_now - make_interval(secs => p_ip_window_seconds)
			THEN v_now
			ELSE auth_rate_limits.window_started_at
		END,
		attempts = CASE
			WHEN auth_rate_limits.window_started_at
				<= v_now - make_interval(secs => p_ip_window_seconds)
			THEN 1
			ELSE auth_rate_limits.attempts + 1
		END;

	IF p_account_key IS NOT NULL THEN
		INSERT INTO auth_rate_limits (key, window_started_at, attempts)
		VALUES (p_account_key, v_now, 1)
		ON CONFLICT (key) DO UPDATE
		SET
			window_started_at = CASE
				WHEN auth_rate_limits.window_started_at
					<= v_now - make_interval(secs => p_account_window_seconds)
				THEN v_now
				ELSE auth_rate_limits.window_started_at
			END,
			attempts = CASE
				WHEN auth_rate_limits.window_started_at
					<= v_now - make_interval(secs => p_account_window_seconds)
				THEN 1
				ELSE auth_rate_limits.attempts + 1
			END;
	END IF;

	INSERT INTO contact_messages (
		id,
		category,
		message,
		reply_email,
		user_id,
		created_at,
		notification_status
	)
	VALUES (
		gen_random_uuid(),
		p_category,
		p_message,
		p_reply_email,
		(SELECT id FROM users WHERE id = p_user_id),
		v_now,
		CASE WHEN p_notification_pending THEN 'pending' ELSE 'disabled' END
	)
	RETURNING id INTO v_message_id;

	IF v_attachment_data IS NOT NULL THEN
		INSERT INTO contact_message_attachments (
			contact_message_id,
			mime_type,
			byte_size,
			data
		)
		VALUES (
			v_message_id,
			v_attachment_mime,
			v_attachment_size,
			v_attachment_data
		);
	END IF;

	IF v_upload_session_id IS NOT NULL THEN
		DELETE FROM contact_upload_sessions WHERE id = v_upload_session_id;
	END IF;

	RETURN QUERY
	SELECT 'accepted'::text, v_message_id, NULL::integer;
END;
$$;

COMMIT;
