import Database from 'better-sqlite3'
import path from 'path'

const DB_PATH = process.env.DATABASE_PATH || './data/mailer.db'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  const dir = path.dirname(DB_PATH)
  const { existsSync, mkdirSync } = require('fs')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  // timeout = SQLite busy timeout: wait up to 15s for a lock instead of failing at once. `next build`
  // loads route modules in parallel workers; without it they raced on journal_mode=WAL and the build died
  // with SQLITE_BUSY "database is locked" (every Railway deploy since 29 Sep 2026 failed this way).
  db = new Database(DB_PATH, { timeout: 15000 })
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.exec(`
    CREATE TABLE IF NOT EXISTS contacts (
      id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, first_name TEXT DEFAULT '',
      last_name TEXT DEFAULT '', tags TEXT DEFAULT '[]', status TEXT DEFAULT 'active',
      last_open_date TEXT, last_click_date TEXT,
      created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS templates (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, subject TEXT DEFAULT '',
      html_content TEXT DEFAULT '', created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, subject TEXT DEFAULT '',
      template_id TEXT, body_html TEXT DEFAULT NULL, status TEXT DEFAULT 'draft', tag TEXT DEFAULT NULL,
      from_name TEXT DEFAULT NULL, from_email TEXT DEFAULT NULL, cc TEXT DEFAULT NULL, bcc TEXT DEFAULT NULL,
      scheduled_at TEXT, started_at TEXT, completed_at TEXT,
      total_recipients INTEGER DEFAULT 0, sent_count INTEGER DEFAULT 0,
      open_count INTEGER DEFAULT 0, click_count INTEGER DEFAULT 0,
      delivered_count INTEGER DEFAULT 0, bounce_count INTEGER DEFAULT 0, complaint_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS tracking (
      id TEXT PRIMARY KEY, email TEXT NOT NULL, status TEXT DEFAULT 'sent',
      created_at TEXT, opened_at TEXT
    );
    CREATE TABLE IF NOT EXISTS sends (
      id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL, contact_id TEXT NOT NULL,
      resend_id TEXT,
      status TEXT DEFAULT 'pending', sent_at TEXT, delivered_at TEXT,
      opened_at TEXT, clicked_at TEXT, bounced_at TEXT,
      error TEXT, FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
      FOREIGN KEY (contact_id) REFERENCES contacts(id)
    );
  `)

  // Migrations for existing DBs
  try { db.exec('ALTER TABLE campaigns ADD COLUMN tag TEXT DEFAULT NULL') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN from_name TEXT DEFAULT NULL') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN from_email TEXT DEFAULT NULL') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN cc TEXT DEFAULT NULL') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN bcc TEXT DEFAULT NULL') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN body_html TEXT DEFAULT NULL') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN delivered_count INTEGER DEFAULT 0') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN bounce_count INTEGER DEFAULT 0') } catch {}
  try { db.exec('ALTER TABLE campaigns ADD COLUMN complaint_count INTEGER DEFAULT 0') } catch {}
  try { db.exec('ALTER TABLE sends ADD COLUMN resend_id TEXT') } catch {}
  try { db.exec('ALTER TABLE sends ADD COLUMN delivered_at TEXT') } catch {}
  try { db.exec('ALTER TABLE sends ADD COLUMN bounced_at TEXT') } catch {}
    try { db.exec("UPDATE contacts SET id = lower(hex(randomblob(16))) WHERE id IS NULL") } catch {}
    try { db.exec("UPDATE sends SET status = 'queued', error = NULL WHERE status = 'processing'") } catch {}
  return db
}
