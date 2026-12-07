BEGIN;

CREATE TABLE IF NOT EXISTS budgets (
	id serial PRIMARY KEY,
	user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	category text NOT NULL,
	monthly_limit real NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS budgets_user_category_idx ON budgets (user_id, category);

ALTER TABLE users ADD COLUMN new_id uuid DEFAULT gen_random_uuid();
ALTER TABLE transactions ADD COLUMN new_id uuid DEFAULT gen_random_uuid();
ALTER TABLE savings_goals ADD COLUMN new_id uuid DEFAULT gen_random_uuid();
ALTER TABLE budgets ADD COLUMN new_id uuid DEFAULT gen_random_uuid();

ALTER TABLE transactions ADD COLUMN new_user_id uuid;
ALTER TABLE savings_goals ADD COLUMN new_user_id uuid;
ALTER TABLE budgets ADD COLUMN new_user_id uuid;
ALTER TABLE sessions ADD COLUMN new_user_id uuid;

UPDATE transactions AS child
SET new_user_id = parent.new_id
FROM users AS parent
WHERE child.user_id = parent.id;

UPDATE savings_goals AS child
SET new_user_id = parent.new_id
FROM users AS parent
WHERE child.user_id = parent.id;

UPDATE budgets AS child
SET new_user_id = parent.new_id
FROM users AS parent
WHERE child.user_id = parent.id;

UPDATE sessions AS child
SET new_user_id = parent.new_id
FROM users AS parent
WHERE child.user_id = parent.id;

ALTER TABLE users ALTER COLUMN new_id SET NOT NULL;
ALTER TABLE transactions ALTER COLUMN new_id SET NOT NULL;
ALTER TABLE savings_goals ALTER COLUMN new_id SET NOT NULL;
ALTER TABLE budgets ALTER COLUMN new_id SET NOT NULL;
ALTER TABLE transactions ALTER COLUMN new_user_id SET NOT NULL;
ALTER TABLE savings_goals ALTER COLUMN new_user_id SET NOT NULL;
ALTER TABLE budgets ALTER COLUMN new_user_id SET NOT NULL;
ALTER TABLE sessions ALTER COLUMN new_user_id SET NOT NULL;

DO $$
DECLARE
	constraint_record record;
BEGIN
	FOR constraint_record IN
		SELECT conrelid::regclass AS table_name, conname
		FROM pg_constraint
		WHERE contype = 'f'
			AND conrelid = ANY (ARRAY[
				'transactions'::regclass,
				'savings_goals'::regclass,
				'budgets'::regclass,
				'sessions'::regclass
			])
	LOOP
		EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', constraint_record.table_name, constraint_record.conname);
	END LOOP;

	FOR constraint_record IN
		SELECT conrelid::regclass AS table_name, conname
		FROM pg_constraint
		WHERE contype = 'p'
			AND conrelid = ANY (ARRAY[
				'users'::regclass,
				'transactions'::regclass,
				'savings_goals'::regclass,
				'budgets'::regclass
			])
	LOOP
		EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', constraint_record.table_name, constraint_record.conname);
	END LOOP;
END $$;

DROP INDEX IF EXISTS budgets_user_category_idx;
DROP INDEX IF EXISTS sessions_user_id_idx;

ALTER TABLE users DROP COLUMN id;
ALTER TABLE users RENAME COLUMN new_id TO id;

ALTER TABLE transactions DROP COLUMN id;
ALTER TABLE transactions DROP COLUMN user_id;
ALTER TABLE transactions RENAME COLUMN new_id TO id;
ALTER TABLE transactions RENAME COLUMN new_user_id TO user_id;

ALTER TABLE savings_goals DROP COLUMN id;
ALTER TABLE savings_goals DROP COLUMN user_id;
ALTER TABLE savings_goals RENAME COLUMN new_id TO id;
ALTER TABLE savings_goals RENAME COLUMN new_user_id TO user_id;

ALTER TABLE budgets DROP COLUMN id;
ALTER TABLE budgets DROP COLUMN user_id;
ALTER TABLE budgets RENAME COLUMN new_id TO id;
ALTER TABLE budgets RENAME COLUMN new_user_id TO user_id;

ALTER TABLE sessions DROP COLUMN user_id;
ALTER TABLE sessions RENAME COLUMN new_user_id TO user_id;

ALTER TABLE users ADD CONSTRAINT users_pkey PRIMARY KEY (id);
ALTER TABLE transactions ADD CONSTRAINT transactions_pkey PRIMARY KEY (id);
ALTER TABLE savings_goals ADD CONSTRAINT savings_goals_pkey PRIMARY KEY (id);
ALTER TABLE budgets ADD CONSTRAINT budgets_pkey PRIMARY KEY (id);

ALTER TABLE transactions
	ADD CONSTRAINT transactions_user_id_users_id_fk
	FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE savings_goals
	ADD CONSTRAINT savings_goals_user_id_users_id_fk
	FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE budgets
	ADD CONSTRAINT budgets_user_id_users_id_fk
	FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE sessions
	ADD CONSTRAINT sessions_user_id_users_id_fk
	FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;

CREATE UNIQUE INDEX budgets_user_category_idx ON budgets (user_id, category);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

COMMIT;
