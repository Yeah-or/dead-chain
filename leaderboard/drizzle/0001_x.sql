-- The X identity is independent of scores and can move to another browser.
CREATE TABLE IF NOT EXISTS x_profiles (
  runner_id INTEGER PRIMARY KEY REFERENCES runners(id),
  x_id TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL COLLATE NOCASE UNIQUE,
  avatar TEXT
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS x_pending (
  state TEXT PRIMARY KEY,
  credential TEXT NOT NULL UNIQUE,
  verifier TEXT NOT NULL,
  expires INTEGER NOT NULL,
  claimed INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS x_expiry ON x_pending(expires);
