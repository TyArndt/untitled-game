-- Accounts, sessions, characters, idempotency keys (Task 6). GDD 13, 15.
-- Minimal data: username, email (for a later reset, never sent to yet), password hash.

CREATE TABLE accounts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL CHECK (username ~ '^[A-Za-z0-9_]{3,20}$'),
  email         text NOT NULL,
  -- argon2id, one string: salt$hash (see password.ts).
  password_hash text NOT NULL,
  age_confirmed boolean NOT NULL CHECK (age_confirmed),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX accounts_username_lower ON accounts (lower(username));

-- The token itself is never stored, only its SHA-256.
CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,
  account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_account ON sessions (account_id);
CREATE INDEX sessions_expires ON sessions (expires_at);

-- Exactly one character per account (UNIQUE on account_id).
CREATE TABLE characters (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL UNIQUE REFERENCES accounts (id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (name ~ '^[A-Za-z][A-Za-z0-9_ -]{2,15}$'),
  hair       integer NOT NULL CHECK (hair BETWEEN 0 AND 16777215),
  clothing   integer NOT NULL CHECK (clothing BETWEEN 0 AND 16777215),
  zone_id    text NOT NULL DEFAULT 'start',
  x          integer NOT NULL,
  y          integer NOT NULL,
  facing     text NOT NULL DEFAULT 'down' CHECK (facing IN ('up', 'down', 'left', 'right')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX characters_name_lower ON characters (lower(name));

-- For Task 10 onward: an action that moves items or currency carries a client-made key, and
-- runs at most once. Insert the key in the same transaction as the change (see withTransaction).
CREATE TABLE idempotency_keys (
  key        text NOT NULL,
  account_id uuid NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  result     jsonb,
  PRIMARY KEY (account_id, key)
);
