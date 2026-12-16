BEGIN;

-- Removes the experimental reply-email verification flow. Reply email
-- confirmation is now handled by an explicit checkbox on the contact form.
DROP TABLE IF EXISTS contact_email_verifications;
DROP FUNCTION IF EXISTS cleanup_contact_email_verifications();
DROP FUNCTION IF EXISTS issue_contact_email_verification(
	text, text, text, text, integer, integer, integer, integer, integer
);
DROP FUNCTION IF EXISTS verify_contact_email_token(text, text, integer);

ALTER TABLE contact_messages
	DROP CONSTRAINT IF EXISTS contact_messages_reply_email_verified_requires_email;

ALTER TABLE contact_messages
	DROP COLUMN IF EXISTS reply_email_verified_at;

-- Restore the original submission function without proof consumption.
DROP FUNCTION IF EXISTS submit_contact_message(
	text, text, text, uuid, text, text, integer, integer, integer, integer, boolean, text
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
	p_notification_pending boolean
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

	-- Keep the shared limiter table bounded. These rows are already expired for
	-- every contact window (at most 24 hours), so active buckets are untouched.
	DELETE FROM auth_rate_limits
	WHERE window_started_at < v_now - interval '2 days';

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

-- Restore the original notification-claim function without the verification
-- timestamp column.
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
		claimed.user_id,
		claimed.notification_attempts;
END;
$$;

COMMIT;
