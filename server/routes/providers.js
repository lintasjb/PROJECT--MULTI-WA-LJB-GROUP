import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import {
  isMaskedApiKey,
  listProvidersForClient,
  testProviderConnection,
} from '../services/aiService.js';
import { getProviderMeta } from '../services/defaultPrompts.js';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res) => {
  const providers = listProvidersForClient();
  const fallbackRow = db
    .prepare("SELECT value FROM settings WHERE key = 'fallback_order'")
    .get();
  let fallbackOrder = ['gemini', 'groq', 'openrouter', 'mistral', 'pollinations', 'custom'];
  if (fallbackRow) {
    try {
      fallbackOrder = JSON.parse(fallbackRow.value);
    } catch {
      // keep default
    }
  }

  return res.json({ providers, fallbackOrder });
});

router.put('/settings/global', (req, res) => {
  const { fallbackOrder } = req.body || {};
  if (!Array.isArray(fallbackOrder) || fallbackOrder.length === 0) {
    return res.status(400).json({ error: 'Urutan fallback harus berupa array.' });
  }

  db.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES ('fallback_order', ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  ).run(JSON.stringify(fallbackOrder));

  return res.json({ ok: true, fallbackOrder });
});

router.put('/:providerId', (req, res) => {
  const { providerId } = req.params;
  const meta = getProviderMeta(providerId);
  if (!meta) {
    return res.status(404).json({ error: 'Provider AI tidak ditemukan.' });
  }

  const current = db
    .prepare('SELECT * FROM ai_providers WHERE provider_id = ?')
    .get(providerId);

  const body = req.body || {};
  const enabled = body.enabled !== undefined ? (body.enabled ? 1 : 0) : current?.enabled || 0;
  const baseUrl =
    body.base_url !== undefined ? String(body.base_url).trim() : current?.base_url || meta.defaultBaseUrl;
  const defaultModel =
    body.default_model !== undefined
      ? String(body.default_model).trim()
      : current?.default_model || meta.defaultModel;

  let nextApiKey = current?.api_key || '';
  if (body.clear_api_key) {
    nextApiKey = '';
  } else if (typeof body.api_key === 'string') {
    const trimmed = body.api_key.trim();
    if (trimmed && !isMaskedApiKey(trimmed)) {
      nextApiKey = trimmed;
    }
  }

  db.prepare(
    `INSERT INTO ai_providers (provider_id, enabled, api_key, base_url, default_model, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(provider_id) DO UPDATE SET
       enabled = excluded.enabled,
       api_key = excluded.api_key,
       base_url = excluded.base_url,
       default_model = excluded.default_model,
       updated_at = datetime('now')`
  ).run(providerId, enabled, nextApiKey, baseUrl, defaultModel);

  const updated = listProvidersForClient().find((p) => p.id === providerId);
  return res.json({ provider: updated });
});

router.post('/:providerId/test', async (req, res) => {
  const { providerId } = req.params;
  try {
    const result = await testProviderConnection(providerId, req.body || {});
    return res.json(result);
  } catch (err) {
    return res.status(400).json({ ok: false, error: err.message });
  }
});

export default router;
