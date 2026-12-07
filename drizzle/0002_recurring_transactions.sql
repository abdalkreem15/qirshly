BEGIN;

CREATE TABLE "recurring_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"title" text NOT NULL,
	"amount" real NOT NULL,
	"type" text NOT NULL,
	"category" text DEFAULT 'General' NOT NULL,
	"frequency" text NOT NULL,
	"start_date" text NOT NULL,
	"next_date" text NOT NULL,
	"occurrences_made" integer DEFAULT 0 NOT NULL,
	"end_date" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX "recurring_transactions_user_due_idx"
	ON "recurring_transactions" ("user_id", "is_active", "next_date");

COMMIT;
