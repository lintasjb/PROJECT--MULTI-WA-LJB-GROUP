import { Router } from 'express';
import { config } from '../config.js';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { logger } from '../services/logger.js';
import { sessionManager } from '../services/sessionManager.js';

const router = Router();

// Public health endpoint for Docker HEALTHCHECK & uptime monitors
router.get('/health', (req, res) => {
  try {
    const dbCheck = db.prepare('SELECT 1 AS ok').get();
    const sessions = db.prepare('SELECT id FROM sessions').all();
    const activeCount = sessions.filter(
      (s) => sessionManager.getLiveState(s.id).liveStatus === 'connected'
    ).length;

    return res.json({
      status: 'ok',
      brand: config.brandName,
      db: dbCheck?.ok === 1 ? 'ok' : 'error',
      uptimeSeconds: Math.floor(process.uptime()),
      memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      sessionsTotal: sessions.length,
      sessionsConnected: activeCount,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      error: err.message,
    });
  }
});

router.get('/system/overview', requireAuth, (req, res) => {
  const sessions = db.prepare('SELECT * FROM sessions ORDER BY created_at ASC').all();
  const connectedCount = sessions.filter(
    (s) => sessionManager.getLiveState(s.id).liveStatus === 'connected'
  ).length;

  const msgStats = db
    .prepare(
      `SELECT
         COUNT(*) AS total_messages,
         SUM(CASE WHEN date(created_at) = date('now') AND sender_type = 'customer' THEN 1 ELSE 0 END) AS incoming_today,
         SUM(CASE WHEN date(created_at) = date('now') AND sender_type = 'bot' THEN 1 ELSE 0 END) AS bot_replies_today
       FROM messages`
    )
    .get();

  const correctionsCount = db
    .prepare('SELECT COUNT(*) AS count FROM corrections WHERE active = 1')
    .get().count;
  const kbCount = db
    .prepare('SELECT COUNT(*) AS count FROM knowledge_base WHERE active = 1')
    .get().count;
  const chatsCount = db.prepare('SELECT COUNT(*) AS count FROM chat_states').get().count;
  const enabledProviders = db
    .prepare('SELECT COUNT(*) AS count FROM ai_providers WHERE enabled = 1')
    .get().count;

  const mem = process.memoryUsage();
  return res.json({
    brand: config.brandName,
    sessionsTotal: sessions.length,
    sessionsConnected: connectedCount,
    incomingToday: Number(msgStats?.incoming_today || 0),
    botRepliesToday: Number(msgStats?.bot_replies_today || 0),
    totalMessages: Number(msgStats?.total_messages || 0),
    activeCorrections: Number(correctionsCount || 0),
    activeKnowledge: Number(kbCount || 0),
    totalChats: Number(chatsCount || 0),
    enabledProviders: Number(enabledProviders || 0),
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round(mem.rss / 1024 / 1024),
    heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
    nodeVersion: process.version,
  });
});

router.get('/system/logs', requireAuth, (req, res) => {
  const limit = Number(req.query.limit || 200);
  return res.json({ logs: logger.getRecent(limit) });
});

router.get('/system/export-knowledge', requireAuth, (req, res) => {
  const corrections = db.prepare('SELECT * FROM corrections ORDER BY id ASC').all();
  const knowledge = db.prepare('SELECT * FROM knowledge_base ORDER BY id ASC').all();
  return res.json({
    exportedAt: new Date().toISOString(),
    brand: config.brandName,
    corrections,
    knowledge,
  });
});

export default router;
