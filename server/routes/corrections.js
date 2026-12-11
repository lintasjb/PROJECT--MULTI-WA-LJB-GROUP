import { Router } from 'express';
import { isValidSessionId } from '../config.js';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { generateReply } from '../services/aiService.js';
import { sessionManager } from '../services/sessionManager.js';

const router = Router();

// --- CORRECTIONS ---

router.get('/corrections', requireAuth, (req, res) => {
  const sessionId = req.query.session_id ? String(req.query.session_id).trim() : '';
  let sql = `
    SELECT c.*, s.display_name AS session_display_name, s.bot_name
    FROM corrections c
    LEFT JOIN sessions s ON s.id = c.session_id
  `;
  const params = [];
  if (sessionId) {
    sql += ' WHERE c.session_id = ? OR c.session_id IS NULL';
    params.push(sessionId);
  }
  sql += ' ORDER BY c.id DESC';

  const rows = db.prepare(sql).all(...params).map((r) => ({
    ...r,
    active: Boolean(r.active),
  }));
  return res.json({ corrections: rows });
});

router.post('/corrections', requireAuth, async (req, res) => {
  const body = req.body || {};
  const sessionId = body.session_id ? String(body.session_id).trim() : null;
  if (sessionId && !isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }

  const customerQuestion = String(body.customer_question || '').trim();
  const wrongAnswer = String(body.wrong_answer || '').trim();
  const correctAnswer = String(body.correct_answer || '').trim();
  const keywords = String(body.keywords || '').trim();
  const matchMode = body.match_mode === 'exact' ? 'exact' : 'guide';
  const active = body.active === undefined ? 1 : body.active ? 1 : 0;

  if (!customerQuestion || !correctAnswer) {
    return res.status(400).json({
      error: 'Pertanyaan pelanggan dan jawaban yang benar wajib diisi.',
    });
  }

  const info = db
    .prepare(
      `INSERT INTO corrections (
        session_id, customer_question, wrong_answer, correct_answer, keywords, match_mode, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(sessionId, customerQuestion, wrongAnswer, correctAnswer, keywords, matchMode, active);

  let revisionSent = false;
  let revisionError = null;
  if (body.send_revision_now && body.target_session_id && body.target_jid) {
    try {
      await sessionManager.sendManualMessage(
        String(body.target_session_id),
        String(body.target_jid),
        `Mohon maaf sebelumnya atas informasi kami. Berikut jawaban yang benar:\n\n${correctAnswer}`,
        { pauseBot: false }
      );
      revisionSent = true;
    } catch (err) {
      revisionError = err.message;
    }
  }

  const created = db
    .prepare('SELECT * FROM corrections WHERE id = ?')
    .get(info.lastInsertRowid);

  return res.status(201).json({
    correction: { ...created, active: Boolean(created.active) },
    revisionSent,
    revisionError,
  });
});

router.put('/corrections/:id', requireAuth, (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const current = db.prepare('SELECT * FROM corrections WHERE id = ?').get(id);
  if (!current) {
    return res.status(404).json({ error: 'Koreksi tidak ditemukan.' });
  }

  const body = req.body || {};
  const sessionId =
    body.session_id !== undefined
      ? body.session_id
        ? String(body.session_id).trim()
        : null
      : current.session_id;
  if (sessionId && !isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }

  const customerQuestion =
    body.customer_question !== undefined
      ? String(body.customer_question).trim()
      : current.customer_question;
  const wrongAnswer =
    body.wrong_answer !== undefined ? String(body.wrong_answer).trim() : current.wrong_answer;
  const correctAnswer =
    body.correct_answer !== undefined
      ? String(body.correct_answer).trim()
      : current.correct_answer;
  const keywords =
    body.keywords !== undefined ? String(body.keywords).trim() : current.keywords;
  const matchMode =
    body.match_mode !== undefined
      ? body.match_mode === 'exact'
        ? 'exact'
        : 'guide'
      : current.match_mode;
  const active = body.active !== undefined ? (body.active ? 1 : 0) : current.active;

  db.prepare(
    `UPDATE corrections SET
      session_id = ?, customer_question = ?, wrong_answer = ?, correct_answer = ?,
      keywords = ?, match_mode = ?, active = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(sessionId, customerQuestion, wrongAnswer, correctAnswer, keywords, matchMode, active, id);

  const updated = db.prepare('SELECT * FROM corrections WHERE id = ?').get(id);
  return res.json({ correction: { ...updated, active: Boolean(updated.active) } });
});

router.delete('/corrections/:id', requireAuth, (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const info = db.prepare('DELETE FROM corrections WHERE id = ?').run(id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Koreksi tidak ditemukan.' });
  }
  return res.json({ ok: true });
});

// --- KNOWLEDGE BASE ---

router.get('/knowledge', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT k.*, s.display_name AS session_display_name, s.bot_name
       FROM knowledge_base k
       LEFT JOIN sessions s ON s.id = k.session_id
       ORDER BY k.priority DESC, k.id DESC`
    )
    .all()
    .map((r) => ({ ...r, active: Boolean(r.active) }));
  return res.json({ knowledge: rows });
});

router.post('/knowledge', requireAuth, (req, res) => {
  const body = req.body || {};
  const sessionId = body.session_id ? String(body.session_id).trim() : null;
  if (sessionId && !isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }

  const category = String(body.category || 'Umum').trim();
  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();
  const keywords = String(body.keywords || '').trim();
  const priority = Math.max(1, Math.min(10, Number.parseInt(body.priority ?? 5, 10)));
  const active = body.active === undefined ? 1 : body.active ? 1 : 0;

  if (!title || !content) {
    return res.status(400).json({ error: 'Judul dan isi pengetahuan wajib diisi.' });
  }

  const info = db
    .prepare(
      `INSERT INTO knowledge_base (session_id, category, title, content, keywords, priority, active)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(sessionId, category, title, content, keywords, priority, active);

  const created = db
    .prepare('SELECT * FROM knowledge_base WHERE id = ?')
    .get(info.lastInsertRowid);
  return res.status(201).json({ knowledge: { ...created, active: Boolean(created.active) } });
});

router.put('/knowledge/:id', requireAuth, (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const current = db.prepare('SELECT * FROM knowledge_base WHERE id = ?').get(id);
  if (!current) {
    return res.status(404).json({ error: 'Data pengetahuan tidak ditemukan.' });
  }

  const body = req.body || {};
  const sessionId =
    body.session_id !== undefined
      ? body.session_id
        ? String(body.session_id).trim()
        : null
      : current.session_id;
  if (sessionId && !isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'ID sesi tidak valid.' });
  }

  const category = body.category !== undefined ? String(body.category).trim() : current.category;
  const title = body.title !== undefined ? String(body.title).trim() : current.title;
  const content = body.content !== undefined ? String(body.content).trim() : current.content;
  const keywords = body.keywords !== undefined ? String(body.keywords).trim() : current.keywords;
  const priority =
    body.priority !== undefined
      ? Math.max(1, Math.min(10, Number.parseInt(body.priority, 10)))
      : current.priority;
  const active = body.active !== undefined ? (body.active ? 1 : 0) : current.active;

  db.prepare(
    `UPDATE knowledge_base SET
      session_id = ?, category = ?, title = ?, content = ?, keywords = ?, priority = ?, active = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(sessionId, category, title, content, keywords, priority, active, id);

  const updated = db.prepare('SELECT * FROM knowledge_base WHERE id = ?').get(id);
  return res.json({ knowledge: { ...updated, active: Boolean(updated.active) } });
});

router.delete('/knowledge/:id', requireAuth, (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const info = db.prepare('DELETE FROM knowledge_base WHERE id = ?').run(id);
  if (info.changes === 0) {
    return res.status(404).json({ error: 'Data pengetahuan tidak ditemukan.' });
  }
  return res.json({ ok: true });
});

// --- AI SIMULATOR ---

router.post('/simulator/chat', requireAuth, async (req, res) => {
  const { sessionId, message, history = [] } = req.body || {};
  if (!sessionId || !isValidSessionId(sessionId)) {
    return res.status(400).json({ error: 'Pilih sesi WhatsApp yang valid terlebih dahulu.' });
  }
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'Pesan simulasi tidak boleh kosong.' });
  }

  const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
  if (!session) {
    return res.status(404).json({ error: 'Sesi tidak ditemukan.' });
  }

  try {
    const result = await generateReply({
      session,
      userMessage: String(message).trim(),
      contactName: 'Pelanggan Uji',
      historyOverride: Array.isArray(history) ? history.slice(-10) : [],
    });

    return res.json({
      session: {
        id: session.id,
        bot_name: session.bot_name,
        bot_title: session.bot_title,
      },
      ...result,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
