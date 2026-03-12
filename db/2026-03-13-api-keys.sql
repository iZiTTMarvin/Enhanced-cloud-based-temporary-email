-- API Keys table for external API authentication
CREATE TABLE IF NOT EXISTS api_keys (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key_hash TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL DEFAULT '',
    created_by TEXT DEFAULT NULL,
    max_batch_size INTEGER DEFAULT NULL,
    daily_limit INTEGER NOT NULL DEFAULT 100,
    daily_used INTEGER NOT NULL DEFAULT 0,
    daily_reset_at TEXT NOT NULL DEFAULT (DATE('now')),
    enabled INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT (datetime('now')),
    updated_at DATETIME DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_api_keys_name ON api_keys(name);
