BEGIN;

-- Allow short greetings such as "hello" (5 characters) while keeping the
-- upper bound and non-blank message constraint unchanged.
ALTER TABLE contact_messages
	DROP CONSTRAINT IF EXISTS contact_messages_message_length;

ALTER TABLE contact_messages
	ADD CONSTRAINT contact_messages_message_length CHECK (
		char_length(message) BETWEEN 5 AND 2000 AND btrim(message) <> ''
	);

COMMIT;
