BEGIN;

-- Optional reply-email verification for Contact Developer.
--
-- Verification links and browser proofs are stored only as SHA-256 hashes.
-- Rows are short-lived: pending links expire, proofs expire, and successful
-- submissions delete the proof in the same transaction that stores the message.
CREATE TABLE IF NOT EXISTS contact_email_verifications (
	id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	email text NOT NULL,
	token_hash text NOT NULL,
	created_at timestamptz NOT NULL DEFAULT now(),
	expires_at timestamptz NOT NULL,
	consumed_at timestamptz,
	proof_hash text,
	proof_expires_at timestamptz,
	used_at timestamptz,
	CONSTRAINT contact_email_verifications_email_valid CHECK (
		char_length(email) BETWEEN 1 AND 254
		AND email = lower(email)
		AND email !~ '[[:cntrl:]]'
		AND btrim(email) = email
	),
	CONSTRAINT contact_email_verifications_token_hash_format CHECK (
		token_hash ~ '^[0-9a-f]{64}$'
	),
	CONSTRAINT contact_email_verifications_proof_hash_format CHECK (
		proof_hash IS NULL OR proof_hash ~ '^[0-9a-f]{64}$'
	),
	CONSTRAINT contact_email_verifications_expiry_after_creation CHECK (
		expires_at > created_at
	),
	CONSTRAINT contact_email_verifications_consumed_consistent CHECK (
		(
			consumed_at IS NULL
			AND proof_hash IS NULL
			AND proof_expires_at IS NULL
			AND used_at IS NULL
		)
		OR (
			consumed_at IS NOT NULL
			AND proof_hash IS NOT NULL
			AND proof_expires_at IS NOT NULL
			AND proof_expires_at > consumed_at
		)
	)
);

CREATE UNIQUE INDEX IF NOT EXISTS contact_email_verifications_token_hash_idx
	ON contact_email_verifications (token_hash);

CREATE UNIQUE INDEX IF NOT EXISTS contact_email_verifications_proof_hash_idx
	ON contact_email_verifications (proof_hash)
	WHERE proof_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS contact_email_verifications_email_idx
	ON contact_email_verifications (email);

CREATE INDEX IF NOT EXISTS contact_email_verifications_expires_at_idx
	ON contact_email_verifications (expires_at);

CREATE INDEX IF NOT EXISTS contact_email_verifications_proof_expires_at_idx
	ON contact_email_verifications (proof_expires_at)
	WHERE proof_expires_at IS NOT NULL;

ALTER TABLE contact_messages
	ADD COLUMN IF NOT EXISTS reply_email_verified_at timestamptz;

ALTER TABLE contact_messages
	DROP CONSTRAINT IF EXISTS contact_messages_reply_email_verified_requires_email;

ALTER TABLE contact_messages
	ADD CONSTRAINT contact_messages_reply_email_verified_requires_email CHECK (
		reply_email_verified_at IS NULL OR reply_email IS NOT NULL
	);

-- Deletes expired, consumed, or already-used verification rows immediately.
-- Called opportunistically by verification/submission functions and by the
-- daily contact cron so expired addresses are not retained indefinitely.
CREATE OR REPLACE FUNCTION cleanup_contact_email_verifications()
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
	v_now timestamptz := clock_timestamp();
	v_deleted integer := 0;
BEGIN
	DELETE FROM contact_email_verifications
	WHERE used_at IS NOT NULL
		OR (consumed_at IS NULL AND expires_at <= v_now)
		OR (
			consumed_at IS NOT NULL
			AND (proof_expires_at IS NULL OR proof_expires_at <= v_now)
		);

	GET DIAGNOSTICS v_deleted = ROW_COUNT;
	RETURN v_deleted;
END;
$$;

-- Atomically rate-limit verification emails and issue one pending token. Only
-- the latest pending token for an address remains valid. Denied requests do not
-- consume either rate-limit allowance, matching submit_contact_message.
CREATE OR REPLACE FUNCTION issue_contact_email_verification(
	p_email text,
	p_token_hash text,
	p_ip_key text,
	p_email_key text,
	p_ip_limit integer,
	p_ip_window_seconds integer,
	p_email_limit integer,
	p_email_window_seconds integer,
	p_expires_seconds integer
)
RETURNS TABLE (outcome text, retry_after_seconds integer)
LANGUAGE plpgsql
AS $$
DECLARE
	v_now timestamptz := clock_timestamp();
	v_keys text[];
	v_key text;
	v_ip_attempts integer := 0;
	v_ip_started timestamptz;
	v_ip_reset boolean := true;
	v_email_attempts integer := 0;
	v_email_started timestamptz;
	v_email_reset boolean := true;
	v_ip_retry integer := 0;
	v_email_retry integer := 0;
BEGIN
	IF p_email IS NULL
		OR char_length(p_email) < 1
		OR char_length(p_email) > 254
		OR p_email <> lower(p_email)
		OR p_email ~ '[[:cntrl:]]'
		OR btrim(p_email) <> p_email THEN
		RAISE EXCEPTION 'Invalid contact verification email.';
	END IF;
	IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
		RAISE EXCEPTION 'Invalid contact verification token hash.';
	END IF;
	IF p_ip_key IS NULL OR btrim(p_ip_key) = '' THEN
		RAISE EXCEPTION 'A contact verification IP rate-limit key is required.';
	END IF;
	IF p_email_key IS NULL OR btrim(p_email_key) = '' THEN
		RAISE EXCEPTION 'A contact verification email rate-limit key is required.';
	END IF;
	IF p_ip_limit < 1 OR p_ip_window_seconds < 1 OR p_email_limit < 1
		OR p_email_window_seconds < 1 THEN
		RAISE EXCEPTION 'Invalid contact verification rate limit configuration.';
	END IF;
	IF p_expires_seconds < 1 OR p_expires_seconds > 86400 THEN
		RAISE EXCEPTION 'Invalid contact verification token lifetime.';
	END IF;

	PERFORM cleanup_contact_email_verifications();

	v_keys := ARRAY[p_ip_key, p_email_key];
	SELECT array_agg(ordered_key ORDER BY ordered_key)
	INTO v_keys
	FROM (SELECT DISTINCT unnest(v_keys) AS ordered_key) AS distinct_keys;

	FOREACH v_key IN ARRAY v_keys LOOP
		PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 0));
	END LOOP;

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

	SELECT attempts, window_started_at
	INTO v_email_attempts, v_email_started
	FROM auth_rate_limits
	WHERE key = p_email_key;

	IF FOUND THEN
		v_email_reset :=
			v_email_started <= v_now - make_interval(secs => p_email_window_seconds);
	ELSE
		v_email_reset := true;
	END IF;

	IF NOT v_email_reset AND v_email_attempts >= p_email_limit THEN
		v_email_retry := GREATEST(
			1,
			CEIL(
				EXTRACT(
					EPOCH FROM (
						v_email_started
						+ make_interval(secs => p_email_window_seconds)
						- v_now
					)
				)
			)
		)::integer;
	END IF;

	IF v_ip_retry > 0 OR v_email_retry > 0 THEN
		RETURN QUERY
		SELECT 'rate_limited'::text, GREATEST(v_ip_retry, v_email_retry);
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

	INSERT INTO auth_rate_limits (key, window_started_at, attempts)
	VALUES (p_email_key, v_now, 1)
	ON CONFLICT (key) DO UPDATE
	SET
		window_started_at = CASE
			WHEN auth_rate_limits.window_started_at
				<= v_now - make_interval(secs => p_email_window_seconds)
			THEN v_now
			ELSE auth_rate_limits.window_started_at
		END,
		attempts = CASE
			WHEN auth_rate_limits.window_started_at
				<= v_now - make_interval(secs => p_email_window_seconds)
			THEN 1
			ELSE auth_rate_limits.attempts + 1
		END;

	-- Requesting a new link replaces any earlier pending link for the address.
	DELETE FROM contact_email_verifications
	WHERE email = p_email
		AND consumed_at IS NULL;

	INSERT INTO contact_email_verifications (email, token_hash, created_at, expires_at)
	VALUES (
		p_email,
		p_token_hash,
		v_now,
		v_now + make_interval(secs => p_expires_seconds)
	);

	RETURN QUERY
	SELECT 'issued'::text, NULL::integer;
END;
$$;

-- Atomically consume a single-use verification link and create a short-lived
-- browser proof. Invalid, expired, and already-used tokens all produce the same
-- 'invalid' outcome. Existing pending links and proofs for the address are
-- removed when a new proof is created.
CREATE OR REPLACE FUNCTION verify_contact_email_token(
	p_token_hash text,
	p_proof_hash text,
	p_proof_expires_seconds integer
)
RETURNS TABLE (outcome text, email text)
LANGUAGE plpgsql
AS $$
DECLARE
	v_now timestamptz := clock_timestamp();
	v_email text;
	v_id uuid;
BEGIN
	IF p_token_hash IS NULL OR p_token_hash !~ '^[0-9a-f]{64}$' THEN
		RAISE EXCEPTION 'Invalid contact verification token hash.';
	END IF;
	IF p_proof_hash IS NULL OR p_proof_hash !~ '^[0-9a-f]{64}$' THEN
		RAISE EXCEPTION 'Invalid contact verification proof hash.';
	END IF;
	IF p_proof_expires_seconds < 1 OR p_proof_expires_seconds > 86400 THEN
		RAISE EXCEPTION 'Invalid contact verification proof lifetime.';
	END IF;

	PERFORM cleanup_contact_email_verifications();

	SELECT contact_email_verifications.email
	INTO v_email
	FROM contact_email_verifications
	WHERE contact_email_verifications.token_hash = p_token_hash
		AND contact_email_verifications.consumed_at IS NULL
		AND contact_email_verifications.expires_at > v_now;

	IF NOT FOUND THEN
		RETURN QUERY
		SELECT 'invalid'::text, NULL::text;
		RETURN;
	END IF;

	-- Serialize verification attempts for the same address so two links cannot
	-- create competing browser proofs.
	PERFORM pg_advisory_xact_lock(
		hashtextextended('contact-email-proof:' || v_email, 0)
	);

	v_now := clock_timestamp();

	UPDATE contact_email_verifications
	SET
		consumed_at = v_now,
		proof_hash = p_proof_hash,
		proof_expires_at = v_now + make_interval(secs => p_proof_expires_seconds)
	WHERE contact_email_verifications.token_hash = p_token_hash
		AND contact_email_verifications.consumed_at IS NULL
		AND contact_email_verifications.expires_at > v_now
	RETURNING contact_email_verifications.id, contact_email_verifications.email
	INTO v_id, v_email;

	IF NOT FOUND THEN
		RETURN QUERY
		SELECT 'invalid'::text, NULL::text;
		RETURN;
	END IF;

	DELETE FROM contact_email_verifications
	WHERE contact_email_verifications.email = v_email
		AND contact_email_verifications.id <> v_id;

	RETURN QUERY
	SELECT 'verified'::text, v_email;
END;
$$;

-- Replaces the original submission function with the same rate limits and
-- message storage, plus atomic consumption of a verified-email proof. Omitting
-- the trailing proof argument keeps the no-email path byte-for-byte equivalent.
DROP FUNCTION IF EXISTS submit_contact_message(
	text, text, text, uuid, text, text, integer, integer, integer, integer, boolean
);

CREATE OR REPLACE FUNCTION submit_contact_message(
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
	p_reply_email_proof_hash text DEFAULT NULL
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
	v_proof_id uuid;
	v_message_id uuid;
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

	PERFORM cleanup_contact_email_verifications();

	-- A provided reply email requires an active, matching browser proof. Check
	-- this before consuming any submission rate-limit allowance.
	IF p_reply_email IS NOT NULL THEN
		IF p_reply_email_proof_hash IS NULL
			OR p_reply_email_proof_hash !~ '^[0-9a-f]{64}$' THEN
			RETURN QUERY
			SELECT 'email_unverified'::text, NULL::uuid, NULL::integer;
			RETURN;
		END IF;

		SELECT contact_email_verifications.id
		INTO v_proof_id
		FROM contact_email_verifications
		WHERE contact_email_verifications.proof_hash = p_reply_email_proof_hash
			AND contact_email_verifications.email = p_reply_email
			AND contact_email_verifications.consumed_at IS NOT NULL
			AND contact_email_verifications.used_at IS NULL
			AND contact_email_verifications.proof_expires_at > v_now
		FOR UPDATE;

		IF NOT FOUND THEN
			RETURN QUERY
			SELECT 'email_unverified'::text, NULL::uuid, NULL::integer;
			RETURN;
		END IF;
	END IF;

	v_keys := ARRAY[p_ip_key];
	IF p_account_key IS NOT NULL THEN
		v_keys := array_append(v_keys, p_account_key);
	END IF;

	-- A deterministic lock order prevents two requests with overlapping keys
	-- from acquiring them in opposite orders.
	SELECT array_agg(ordered_key ORDER BY ordered_key)
	INTO v_keys
	FROM unnest(v_keys) AS ordered_key;

	FOREACH v_key IN ARRAY v_keys LOOP
		PERFORM pg_advisory_xact_lock(hashtextextended(v_key, 0));
	END LOOP;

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

	IF p_reply_email IS NOT NULL THEN
		-- Consume the browser proof in the same transaction that stores the
		-- message. Deleting the row also removes the pending email record.
		DELETE FROM contact_email_verifications WHERE id = v_proof_id;
	END IF;

	INSERT INTO contact_messages (
		id,
		category,
		message,
		reply_email,
		reply_email_verified_at,
		user_id,
		created_at,
		notification_status
	)
	VALUES (
		gen_random_uuid(),
		p_category,
		p_message,
		p_reply_email,
		CASE WHEN p_reply_email IS NOT NULL THEN v_now ELSE NULL END,
		-- If the account is deleted between session lookup and this insert, keep
		-- the message as an anonymous submission rather than failing it.
		(SELECT id FROM users WHERE id = p_user_id),
		v_now,
		CASE WHEN p_notification_pending THEN 'pending' ELSE 'disabled' END
	)
	RETURNING id INTO v_message_id;

	RETURN QUERY
	SELECT 'accepted'::text, v_message_id, NULL::integer;
END;
$$;

-- Include the reply-email verification timestamp in claimed notification rows
-- so the email sender can avoid presenting an unverified address as reply-to.
DROP FUNCTION IF EXISTS claim_contact_notifications(integer, uuid);

CREATE FUNCTION claim_contact_notifications(
	p_limit integer,
	p_message_id uuid DEFAULT NULL
)
RETURNS TABLE (
	id uuid,
	claim_token uuid,
	category text,
	message text,
	reply_email text,
	reply_email_verified_at timestamptz,
	user_id uuid,
	attempts integer
)
LANGUAGE plpgsql
AS $$
BEGIN
	IF p_limit < 1 OR p_limit > 50 THEN
		RAISE EXCEPTION 'Contact notification claim limit must be between 1 and 50.';
	END IF;

	RETURN QUERY
	WITH candidates AS (
		SELECT contact_messages.id
		FROM contact_messages
		WHERE contact_messages.notification_status IN ('pending', 'failed')
			AND (
				contact_messages.notification_claimed_until IS NULL
				OR contact_messages.notification_claimed_until <= clock_timestamp()
			)
			AND (p_message_id IS NULL OR contact_messages.id = p_message_id)
		ORDER BY contact_messages.created_at, contact_messages.id
		LIMIT p_limit
		FOR UPDATE SKIP LOCKED
	)
	UPDATE contact_messages AS claimed
	SET
		notification_status = 'pending',
		notification_claim_token = gen_random_uuid(),
		notification_claimed_until = clock_timestamp() + interval '2 minutes',
		notification_attempts = claimed.notification_attempts + 1,
		notification_last_attempt_at = clock_timestamp()
	FROM candidates
	WHERE claimed.id = candidates.id
	RETURNING
		claimed.id,
		claimed.notification_claim_token,
		claimed.category,
		claimed.message,
		claimed.reply_email,
		claimed.reply_email_verified_at,
		claimed.user_id,
		claimed.notification_attempts;
END;
$$;

COMMIT;
