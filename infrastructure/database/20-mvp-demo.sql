-- Isolated, additive local demonstration migration. Never touches real user tables.
CREATE SCHEMA IF NOT EXISTS mvp_demo;
CREATE TABLE IF NOT EXISTS mvp_demo.state (
 id smallint PRIMARY KEY CHECK (id = 1),
 data jsonb NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS mvp_demo.sessions (
 token_hash text PRIMARY KEY,
 user_id text NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS mvp_demo_sessions_expiry ON mvp_demo.sessions(expires_at);
