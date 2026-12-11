import { Router } from 'express';
import { isValidSessionId } from '../config.js';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { DEFAULT_WIFI_SYSTEM_PROMPT } from '../services/defaultPrompts.js';
import { sessionManager } from '../services/sessionManager.js';

const router = Router();
router.use(requireAuth);

function mapSessionRow(row) {
  const live = sessionManager.getLiveState(row.id);
  const todayStats = db
    .prepare(
      `SELECT
         SUM(CASE WHEN sender_type = 'customer' THEN 1 ELSE 0 END) AS incoming_today,
         SUM(CASE WHEN sender_type = 'bot' THEN 1 ELSE 0 END) AS bot_replies_today
       FROM messages
       WHERE session_id = ? AND date(created_at) = date('now')`
    )
    .get(row.id);

  return {
    ...row,
    bot_enabled: Boolean(row.bot_enabled),
    ignore_groups: Boolean(row.ignore_groups),
    auto_start: Boolean(row.auto_start),
    liveStatus: live.liveStatus !== 'disconnected' ? live.liveStatus : row.status,
    qrDataUrl: live.qrDataUrl,
    pairingCode: live.pairingCode,
    reconnectAttempts: live.reconnectAttempts,
    incomingToday: Number(todayStats?.incoming_today || 0),
    botRepliesToday: Number(todayStats?.bot_replies_today || 0),
  };
}

router.get('/', (req, res) => {
  const rows = db.prepare('SELECT * FROM sessions ORDER BY created_at ASC').all();
  return res.json({
    sessions: rows.map(mapSessionRow),
    defaultPrompt: DEFAULT_WIFI_SYSTEM_PROMPT,
  });
});

router.post('/', (req, res) => {
  const body = req.body || {};
  const id = String(body.id || '').trim().toLowerCase();

  if (!isValidSessionId(id)) {
    return res.status(400).json({
      error:
        'ID sesi harus 2-40 karakter dan hanya boleh huruf kecil (a-z), angka (0-9), tanda hubung (-), atau garis bawah (_).',
    });
  }

  const existing = db.prepare('SELECT id FROM sessions WHERE id = ?').get(id);
  if (existing) {
    return res.status(409).json({ error: `Sesi dengan ID "${id}" sudah ada.` });
  }

  const displayName = String(body.display_name || id).trim();
  const botName = String(body.bot_name || 'Sinta').trim();
  const botTitle = String(
    body.bot_title || 'Customer Service WiFi LintasJB Group'
  ).trim();
  const botGreeting = String(
    body.bot_greeting ||
      `Halo! Saya ${botName}, ${botTitle}. Ada yang bisa saya bantu hari ini?`
  ).trim();
  const systemPrompt = String(body.system_prompt || '').trim() || DEFAULT_WIFI_SYSTEM_PROMPT;
  const aiProvider = String(body.ai_provider || 'pollinations').trim();
  const aiModel = String(body.ai_model || 'openai').trim();
  const fallbackProvider = String(body.fallback_provider || 'pollinations').trim();
  const temperature = Math.max(0, Math.min(1.5, Number(body.temperature ?? 0.4)));
  const maxHistory = Math.max(0, Math.min(30, Number.parseInt(body.max_history ?? 10, 10)));
  const replyDelayMs = Math.max(300, Math.min(8000, Number.parseInt(body.reply_delay_ms ?? 1200, 10)));
  const takeoverMins = Math.max(0, Math.min(1440, Number.parseInt(body.human_takeover_minutes ?? 30, 10)));

  const botEnabled = body.bot_enabled === undefined ? 1 : body.bot_enabled ? 1 : 0;
  const ignoreGroups = body.ignore_groups === undefined ? 1 : body.ignore_groups ? 1 : 0;
  const autoStart = body.auto_start ? 1 : 0;

  db.prepare(
    `INSERT INTO sessions (
      id, display_name, status, bot_enabled, bot_name, bot_title, bot_greeting,
      system_prompt, ai_provider, ai_model, fallback_provider, temperature,
      max_history, reply_delay_ms, ignore_groups, human_takeover_minutes, auto_start
    ) VALUES (?, ?, 'disconnected', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    displayName,
    botEnabled,
    botName,
    botTitle,
    botGreeting,
    systemPrompt,
    aiProvider,
    aiModel,
    fallbackProvider,
    temperature,
    maxHistory,
    replyDelayMs,
    ignoreGroups,
    takeoverMins,
    autoStart
  );

  const created = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  return res.status(201).json({ session: mapSessionRow(created) });
});

router.put('/:id', (req, res) => {
  const id = req.params.id;
  if (!isValidSessionId(id)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }

  const current = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  if (!current) {
    return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  }

  const body = req.body || {};
  const displayName =
    body.display_name !== undefined ? String(body.display_name).trim() : current.display_name;
  const botName =
    body.bot_name !== undefined ? String(body.bot_name).trim() : current.bot_name;
  const botTitle =
    body.bot_title !== undefined ? String(body.bot_title).trim() : current.bot_title;
  const botGreeting =
    body.bot_greeting !== undefined ? String(body.bot_greeting).trim() : current.bot_greeting;
  const systemPrompt =
    body.system_prompt !== undefined
      ? String(body.system_prompt).trim() || DEFAULT_WIFI_SYSTEM_PROMPT
      : current.system_prompt;
  const aiProvider =
    body.ai_provider !== undefined ? String(body.ai_provider).trim() : current.ai_provider;
  const aiModel =
    body.ai_model !== undefined ? String(body.ai_model).trim() : current.ai_model;
  const fallbackProvider =
    body.fallback_provider !== undefined
      ? String(body.fallback_provider).trim()
      : current.fallback_provider;

  const temperature =
    body.temperature !== undefined
      ? Math.max(0, Math.min(1.5, Number(body.temperature)))
      : current.temperature;
  const maxHistory =
    body.max_history !== undefined
      ? Math.max(0, Math.min(30, Number.parseInt(body.max_history, 10)))
      : current.max_history;
  const replyDelayMs =
    body.reply_delay_ms !== undefined
      ? Math.max(300, Math.min(8000, Number.parseInt(body.reply_delay_ms, 10)))
      : current.reply_delay_ms;
  const takeoverMins =
    body.human_takeover_minutes !== undefined
      ? Math.max(0, Math.min(1440, Number.parseInt(body.human_takeover_minutes, 10)))
      : current.human_takeover_minutes;

  const botEnabled =
    body.bot_enabled !== undefined ? (body.bot_enabled ? 1 : 0) : current.bot_enabled;
  const ignoreGroups =
    body.ignore_groups !== undefined ? (body.ignore_groups ? 1 : 0) : current.ignore_groups;
  const autoStart =
    body.auto_start !== undefined ? (body.auto_start ? 1 : 0) : current.auto_start;

  db.prepare(
    `UPDATE sessions SET
      display_name = ?, bot_enabled = ?, bot_name = ?, bot_title = ?, bot_greeting = ?,
      system_prompt = ?, ai_provider = ?, ai_model = ?, fallback_provider = ?,
      temperature = ?, max_history = ?, reply_delay_ms = ?, ignore_groups = ?,
      human_takeover_minutes = ?, auto_start = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    displayName,
    botEnabled,
    botName,
    botTitle,
    botGreeting,
    systemPrompt,
    aiProvider,
    aiModel,
    fallbackProvider,
    temperature,
    maxHistory,
    replyDelayMs,
    ignoreGroups,
    takeoverMins,
    autoStart,
    id
  );

  const updated = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  return res.json({ session: mapSessionRow(updated) });
});

router.delete('/:id', async (req, res) => {
  const id = req.params.id;
  if (!isValidSessionId(id)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }

  const current = db.prepare('SELECT id FROM sessions WHERE id = ?').get(id);
  if (!current) {
    return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  }

  await sessionManager.stopSession(id, { logout: false, clearAuth: true });
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
  return res.json({ ok: true });
});

router.post('/:id/connect', async (req, res) => {
  const id = req.params.id;
  if (!isValidSessionId(id)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  try {
    const state = await sessionManager.startSession(id);
    return res.json({ ok: true, state });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/pairing-code', async (req, res) => {
  const id = req.params.id;
  if (!isValidSessionId(id)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  const { phoneNumber } = req.body || {};
  if (!phoneNumber) {
    return res.status(400).json({ error: 'Nomor HP wajib diisi.' });
  }
  try {
    const code = await sessionManager.requestPairingCode(id, phoneNumber);
    return res.json({ ok: true, pairingCode: code });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/restart', async (req, res) => {
  const id = req.params.id;
  if (!isValidSessionId(id)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  try {
    const state = await sessionManager.restartSession(id);
    return res.json({ ok: true, state });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/logout', async (req, res) => {
  const id = req.params.id;
  if (!isValidSessionId(id)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  try {
    await sessionManager.stopSession(id, { logout: true, clearAuth: true });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/:id/send', async (req, res) => {
  const id = req.params.id;
  if (!isValidSessionId(id)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }
  const { to, text, pauseBot = true } = req.body || {};
  if (!to || !text) {
    return res.status(400).json({ error: 'Nomor tujuan dan isi pesan wajib diisi.' });
  }
  try {
    const msg = await sessionManager.sendManualMessage(id, to, text, { pauseBot: Boolean(pauseBot) });
    return res.json({ ok: true, message: msg });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
