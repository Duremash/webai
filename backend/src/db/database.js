const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_DIR = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

const db = new Database(path.join(DB_DIR, 'webai.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  username TEXT UNIQUE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  verification_code TEXT,
  verification_expires INTEGER,
  registration_complete INTEGER NOT NULL DEFAULT 0,
  language TEXT NOT NULL DEFAULT 'ru',
  theme TEXT NOT NULL DEFAULT 'auto',
  ai_personality TEXT NOT NULL DEFAULT 'friendly',
  ai_style TEXT NOT NULL DEFAULT 'balanced',
  ai_response_length TEXT NOT NULL DEFAULT 'medium',
  ai_creativity TEXT NOT NULL DEFAULT 'medium',
  ai_formality TEXT NOT NULL DEFAULT 'neutral',
  ai_positivity TEXT NOT NULL DEFAULT 'medium',
  ai_language TEXT NOT NULL DEFAULT 'auto',
  avatar_type TEXT DEFAULT 'default',
  avatar_data TEXT,
  memory_enabled INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 500,
  points_reset_date TEXT NOT NULL DEFAULT '1970-01-01',
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  lockout_until INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS memory_facts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  fact_key TEXT NOT NULL,
  fact_value TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS chats (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Новый чат',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK(role IN ('user','assistant')),
  content TEXT NOT NULL,
  edited INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_chats_user ON chats(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_memory_user ON memory_facts(user_id);
`);

// Lightweight migration guard: if this database was created before the
// points system existed, add the missing columns instead of failing.
const userColumns = db.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
if (!userColumns.includes('points')) {
  db.exec("ALTER TABLE users ADD COLUMN points INTEGER NOT NULL DEFAULT 500");
}
if (!userColumns.includes('points_reset_date')) {
  db.exec("ALTER TABLE users ADD COLUMN points_reset_date TEXT NOT NULL DEFAULT '1970-01-01'");
}

module.exports = db;
