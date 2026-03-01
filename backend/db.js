const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '../data/lexicon.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// ── SCHEMA ──────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    username  TEXT NOT NULL UNIQUE,
    email     TEXT NOT NULL UNIQUE,
    password  TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS decks (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    color      TEXT NOT NULL DEFAULT '#7c6ef8',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS vocab (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    deck_id      INTEGER REFERENCES decks(id) ON DELETE SET NULL,
    word         TEXT NOT NULL,
    translation  TEXT NOT NULL,
    lang_from    TEXT NOT NULL DEFAULT 'en-US',
    lang_to      TEXT NOT NULL DEFAULT 'id-ID',
    example      TEXT,
    tags         TEXT DEFAULT '[]',
    next_review  INTEGER DEFAULT (strftime('%s','now') * 1000),
    interval_days INTEGER DEFAULT 0,
    repetitions  INTEGER DEFAULT 0,
    ease_factor  REAL DEFAULT 2.5,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    log_date  TEXT NOT NULL,
    reviews   INTEGER DEFAULT 0,
    UNIQUE(user_id, log_date)
  );

  CREATE INDEX IF NOT EXISTS idx_vocab_user    ON vocab(user_id);
  CREATE INDEX IF NOT EXISTS idx_vocab_deck    ON vocab(deck_id);
  CREATE INDEX IF NOT EXISTS idx_vocab_review  ON vocab(next_review);
  CREATE INDEX IF NOT EXISTS idx_decks_user    ON decks(user_id);
  CREATE INDEX IF NOT EXISTS idx_activity_user ON activity_log(user_id);
`);

module.exports = db;
