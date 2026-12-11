import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { config, isValidSessionId } from '../config.js';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { sessionManager } from '../services/sessionManager.js';

const router = Router();
router.use(requireAuth);

const SAFE_FILENAME_REGEX = /^[a-zA-Z0-9._-]+$/;

router.get('/media/:sessionId/:filename', (req, res) => {
  const { sessionId, filename } = req.params;
  if (!isValidSessionId(sessionId) || !SAFE_FILENAME_REGEX.test(filename || '')) {
    return res.status(400).json({ error: 'Parameter media tidak valid.' });
  }

  const baseDir = path.resolve(config.dataDir, 'media', sessionId);
  const filePath = path.resolve(baseDir, filename);
  if (!filePath.startsWith(baseDir + path.sep) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'File media tidak ditemukan.' });
  }

  return res.sendFile(filePath);
});

router.get('/', (req, res) => {
  const sessionId = req.query.session_id ? String(req.query.session_id).trim() : '';
  const search = req.query.search ? String(req.query.search).trim().toLowerCase() : '';

  let sql = `
    SELECT
      cs.session_id,
      cs.remote_jid,
      cs.contact_name,
      cs.bot_paused_until,
      cs.last_message_at,
      cs.unread_count,
      s.display_name AS session_display_name,
      s.bot_name,
      s.bot_title,
      (
        SELECT message_text FROM messages m
        WHERE m.session_id = cs.session_id AND m.remote_jid = cs.remote_jid
        ORDER BY m.id DESC LIMIT 1
      ) AS last_message_text,
      (
        SELECT sender_type FROM messages m
        WHERE m.session_id = cs.session_id AND m.remote_jid = cs.remote_jid
        ORDER BY m.id DESC LIMIT 1
      ) AS last_sender_type
    FROM chat_states cs
    JOIN sessions s ON s.id = cs.session_id
    WHERE 1 = 1
  `;
  const params = [];

  if (sessionId) {
    sql += ' AND cs.session_id = ?';
    params.push(sessionId);
  }

  if (search) {
    sql += ' AND (LOWER(cs.contact_name) LIKE ? OR LOWER(cs.remote_jid) LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }

  sql += ' ORDER BY cs.last_message_at DESC LIMIT 100';

  const chats = db.prepare(sql).all(...params);
  return res.json({ chats });
});

router.get('/:sessionId/:jid/messages', (req, res) => {
  const { sessionId, jid } = req.params;
  if (!isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  const remoteJid = decodeURIComponent(jid);

  db.prepare(
    'UPDATE chat_states SET unread_count = 0 WHERE session_id = ? AND remote_jid = ?'
  ).run(sessionId, remoteJid);

  const messages = db
    .prepare(
      `SELECT m.*, trigger_msg.message_text AS trigger_question_text
       FROM messages m
       LEFT JOIN messages trigger_msg ON trigger_msg.id = m.reply_to_message_id
       WHERE m.session_id = ? AND m.remote_jid = ?
       ORDER BY m.id ASC
       LIMIT 300`
    )
    .all(sessionId, remoteJid);

  const chatState = db
    .prepare('SELECT * FROM chat_states WHERE session_id = ? AND remote_jid = ?')
    .get(sessionId, remoteJid);

  const session = db
    .prepare('SELECT id, display_name, bot_name, bot_title, bot_enabled FROM sessions WHERE id = ?')
    .get(sessionId);

  return res.json({ messages, chatState, session });
});

router.post('/:sessionId/:jid/reply', async (req, res) => {
  const { sessionId, jid } = req.params;
  if (!isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  const remoteJid = decodeURIComponent(jid);
  const { text, pauseBot = true } = req.body || {};

  if (!text || !String(text).trim()) {
    return res.status(400).json({ error: 'Isi balasan tidak boleh kosong.' });
  }

  try {
    const saved = await sessionManager.sendManualMessage(sessionId, remoteJid, String(text).trim(), {
      pauseBot: Boolean(pauseBot),
    });
    return res.json({ ok: true, message: saved });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:sessionId/:jid/bot-toggle', (req, res) => {
  const { sessionId, jid } = req.params;
  if (!isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  const remoteJid = decodeURIComponent(jid);
  const { paused, minutes = 60 } = req.body || {};

  const pausedUntil = paused
    ? new Date(Date.now() + Math.max(1, Number(minutes)) * 60 * 1000).toISOString()
    : null;

  db.prepare(
    `INSERT INTO chat_states (session_id, remote_jid, contact_name, bot_paused_until, last_message_at, unread_count)
     VALUES (?, ?, '', ?, datetime('now'), 0)
     ON CONFLICT(session_id, remote_jid) DO UPDATE SET bot_paused_until = excluded.bot_paused_until`
  ).run(sessionId, remoteJid, pausedUntil);

  return res.json({ ok: true, bot_paused_until: pausedUntil });
});

export default router;
