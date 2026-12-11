import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import {
  DEFAULT_KNOWLEDGE_BASE,
  DEFAULT_WIFI_SYSTEM_PROMPT,
  PROVIDER_CATALOG,
} from './services/defaultPrompts.js';
import { logger } from './services/logger.js';

export const db = new DatabaseSync(config.dbPath);

export function initDatabase() {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'admin',
      must_change_password INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      phone_number TEXT,
      status TEXT NOT NULL DEFAULT 'disconnected',
      bot_enabled INTEGER NOT NULL DEFAULT 1,
      bot_name TEXT NOT NULL DEFAULT 'Sinta',
      bot_title TEXT NOT NULL DEFAULT 'Customer Service WiFi LintasJB Group',
      bot_greeting TEXT NOT NULL DEFAULT 'Halo! Saya siap membantu seputar layanan WiFi LintasJB Group.',
      system_prompt TEXT NOT NULL DEFAULT '',
      ai_provider TEXT NOT NULL DEFAULT 'pollinations',
      ai_model TEXT NOT NULL DEFAULT 'openai',
      fallback_provider TEXT NOT NULL DEFAULT 'pollinations',
      temperature REAL NOT NULL DEFAULT 0.4,
      max_history INTEGER NOT NULL DEFAULT 10,
      reply_delay_ms INTEGER NOT NULL DEFAULT 1200,
      ignore_groups INTEGER NOT NULL DEFAULT 1,
      human_takeover_minutes INTEGER NOT NULL DEFAULT 30,
      auto_start INTEGER NOT NULL DEFAULT 0,
      last_connected_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_providers (
      provider_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      api_key TEXT NOT NULL DEFAULT '',
      base_url TEXT NOT NULL DEFAULT '',
      default_model TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT NOT NULL,
      remote_jid TEXT NOT NULL,
      contact_name TEXT NOT NULL DEFAULT '',
      sender_type TEXT NOT NULL CHECK (sender_type IN ('customer', 'bot', 'admin')),
      message_text TEXT NOT NULL,
      wa_message_id TEXT,
      ai_provider_used TEXT,
      ai_model_used TEXT,
      matched_correction_id INTEGER,
      reply_to_message_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_messages_session_jid_created
      ON messages(session_id, remote_jid, created_at);

    CREATE INDEX IF NOT EXISTS idx_messages_created
      ON messages(created_at);

    CREATE TABLE IF NOT EXISTS chat_states (
      session_id TEXT NOT NULL,
      remote_jid TEXT NOT NULL,
      contact_name TEXT NOT NULL DEFAULT '',
      bot_paused_until TEXT,
      last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
      unread_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (session_id, remote_jid),
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS corrections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      customer_question TEXT NOT NULL,
      wrong_answer TEXT NOT NULL DEFAULT '',
      correct_answer TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      match_mode TEXT NOT NULL DEFAULT 'guide' CHECK (match_mode IN ('guide', 'exact')),
      active INTEGER NOT NULL DEFAULT 1,
      hit_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS knowledge_base (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      category TEXT NOT NULL DEFAULT 'Umum',
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      keywords TEXT NOT NULL DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 5,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
    );
  `);

  ensureColumn('messages', 'media_path', 'TEXT');
  ensureColumn('messages', 'media_type', 'TEXT');

  seedInitialData();
  logger.info('DB', `SQLite siap di ${config.dbPath}`);
}

function ensureColumn(tableName, columnName, columnDef) {
  const cols = db.prepare(`PRAGMA table_info(${tableName})`).all();
  if (!cols.some((c) => c.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
    logger.info('DB', `Migrasi kolom ${tableName}.${columnName} ditambahkan.`);
  }
}

function seedInitialData() {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    const hash = bcrypt.hashSync(config.adminPassword, 10);
    db.prepare(
      `INSERT INTO users (username, password_hash, role, must_change_password)
       VALUES (?, ?, 'admin', 1)`
    ).run(config.adminUsername, hash);
    logger.info('DB', `Akun admin default "${config.adminUsername}" dibuat.`);
  }

  const insertProvider = db.prepare(
    `INSERT OR IGNORE INTO ai_providers (provider_id, enabled, api_key, base_url, default_model)
     VALUES (?, ?, '', ?, ?)`
  );
  for (const provider of PROVIDER_CATALOG) {
    const defaultEnabled = provider.id === 'pollinations' ? 1 : 0;
    insertProvider.run(
      provider.id,
      defaultEnabled,
      provider.defaultBaseUrl,
      provider.defaultModel
    );
  }

  db.prepare(
    `INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`
  ).run('fallback_order', JSON.stringify(['gemini', 'groq', 'openrouter', 'mistral', 'pollinations', 'custom']));

  const kbCount = db.prepare('SELECT COUNT(*) AS count FROM knowledge_base').get().count;
  if (kbCount === 0) {
    const insertKb = db.prepare(
      `INSERT INTO knowledge_base (session_id, category, title, content, keywords, priority, active)
       VALUES (NULL, ?, ?, ?, ?, ?, 1)`
    );
    for (const item of DEFAULT_KNOWLEDGE_BASE) {
      insertKb.run(item.category, item.title, item.content, item.keywords, item.priority);
    }
    logger.info('DB', `Seed ${DEFAULT_KNOWLEDGE_BASE.length} template Knowledge Base WiFi.`);
  }

  const sessionCount = db.prepare('SELECT COUNT(*) AS count FROM sessions').get().count;
  if (sessionCount === 0) {
    db.prepare(
      `INSERT INTO sessions (
        id, display_name, status, bot_enabled, bot_name, bot_title, bot_greeting,
        system_prompt, ai_provider, ai_model, fallback_provider,
        temperature, max_history, reply_delay_ms, ignore_groups, human_takeover_minutes, auto_start
      ) VALUES (?, ?, 'disconnected', 1, ?, ?, ?, ?, 'pollinations', 'openai', 'pollinations', 0.4, 10, 1200, 1, 30, 0)`
    ).run(
      'cs-utama',
      'CS WiFi Utama',
      'Sinta',
      'Customer Service WiFi LintasJB Group',
      'Halo! Saya Sinta, Customer Service WiFi LintasJB Group. Ada yang bisa saya bantu hari ini?',
      DEFAULT_WIFI_SYSTEM_PROMPT
    );
    logger.info('DB', 'Seed sesi awal "cs-utama" dengan Bot AI "Sinta".');
  }
}

export function closeDatabase() {
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    db.close();
  } catch (err) {
    logger.warn('DB', `Gagal menutup database dengan bersih: ${err.message}`);
  }
}
