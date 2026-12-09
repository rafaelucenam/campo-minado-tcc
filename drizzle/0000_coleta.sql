CREATE TABLE sessions (
 code TEXT PRIMARY KEY, token_hash TEXT NOT NULL, profile_json TEXT NOT NULL,
 experience TEXT NOT NULL, first_grid TEXT NOT NULL, configuration TEXT NOT NULL,
 created_at TEXT NOT NULL, document TEXT, revision INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX allocation_counts ON sessions(experience, first_grid, configuration);
--> statement-breakpoint
CREATE TABLE dev_logins (token_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE request_limits (key TEXT PRIMARY KEY, started INTEGER NOT NULL, count INTEGER NOT NULL);
