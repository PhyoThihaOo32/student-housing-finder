BEGIN;

CREATE TABLE IF NOT EXISTS staff_account (
    staff_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email text NOT NULL CHECK (email = lower(btrim(email)) AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
    password_hash text NOT NULL CHECK (password_hash ~ '^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$'),
    is_active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS staff_account_email_unique ON staff_account (lower(email));

COMMIT;
