import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  cleanReplyBrandText,
  getIndonesianTimeContext,
  sanitizeCustomerName,
} from '../server/services/aiService.js';
import {
  extractIncomingPayload,
  isPersonalDirectChat,
} from '../server/services/sessionManager.js';

const TEST_PORT = 3456;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const TMP_ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'lintasjb-test-'));
const DATA_DIR = path.join(TMP_ROOT, 'data');
const SESSIONS_DIR = path.join(TMP_ROOT, 'sessions');

const ADMIN_USER = 'admin';
const ADMIN_PASS = 'TestPass@2026';

let serverProc = null;

async function waitForHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return await res.json();
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Server gagal merespons /api/health dalam batas waktu');
}

async function api(urlPath, { method = 'GET', token = '', body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE_URL}${urlPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function run() {
  console.log('Memulai server uji di port', TEST_PORT);
  serverProc = spawn(process.execPath, ['server/index.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(TEST_PORT),
      NODE_ENV: 'test',
      DATA_DIR,
      SESSIONS_DIR,
      ADMIN_USERNAME: ADMIN_USER,
      ADMIN_PASSWORD: ADMIN_PASS,
      DISABLE_AUTH_RATE_LIMIT: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderrBuf = '';
  serverProc.stderr.on('data', (d) => {
    stderrBuf += d.toString();
  });

  try {
    // 1. Health check
    const health = await waitForHealth();
    assert.equal(health.status, 'ok');
    assert.equal(health.db, 'ok');
    assert.equal(health.brand, 'LintasJB Group');
    console.log('✓ 1. Health endpoint & SQLite WAL OK');

    // 2. Auth protection check
    const unauth = await api('/api/sessions');
    assert.equal(unauth.status, 401);
    console.log('✓ 2. Proteksi endpoint tanpa token mengembalikan 401');

    // 3. Login negative + positive
    const badLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { username: ADMIN_USER, password: 'salah-password' },
    });
    assert.equal(badLogin.status, 401);

    const goodLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { username: ADMIN_USER, password: ADMIN_PASS },
    });
    assert.equal(goodLogin.status, 200);
    assert.ok(goodLogin.data.token);
    const token = goodLogin.data.token;
    console.log('✓ 3. Login JWT & penolakan password salah OK');

    // 4. Multi-session creation with distinct bot names & titles
    const s1 = await api('/api/sessions', {
      method: 'POST',
      token,
      body: {
        id: 'cs-area-1',
        display_name: 'CS WiFi Area Timur',
        bot_name: 'Nadia',
        bot_title: 'Customer Service WiFi LintasJB Group Area Timur',
        ai_provider: 'pollinations',
        ai_model: 'openai',
      },
    });
    assert.equal(s1.status, 201);
    assert.equal(s1.data.session.bot_name, 'Nadia');

    const s2 = await api('/api/sessions', {
      method: 'POST',
      token,
      body: {
        id: 'cs-area-2',
        display_name: 'CS WiFi Area Barat',
        bot_name: 'Raka',
        bot_title: 'Customer Service WiFi LintasJB Group Area Barat',
        ai_provider: 'pollinations',
        ai_model: 'openai',
      },
    });
    assert.equal(s2.status, 201);
    assert.equal(s2.data.session.bot_name, 'Raka');
    console.log('✓ 4. Multi-sesi WA dengan nama & gelar bot AI berbeda (Nadia & Raka) OK');

    // 5. Security: path traversal & invalid sessionId rejected
    const badSession = await api('/api/sessions', {
      method: 'POST',
      token,
      body: { id: '../etc', display_name: 'Bad' },
    });
    assert.equal(badSession.status, 400);

    // Security: provider API key masking
    const saveProv = await api('/api/providers/gemini', {
      method: 'PUT',
      token,
      body: { enabled: true, api_key: 'AIzaSySecretTestKey1234567890' },
    });
    assert.equal(saveProv.status, 200);
    assert.equal(saveProv.data.provider.hasApiKey, true);
    assert.ok(saveProv.data.provider.apiKeyMasked.includes('****'));
    assert.ok(!JSON.stringify(saveProv.data).includes('AIzaSySecretTestKey1234567890'));
    console.log('✓ 5. Validasi path-traversal & masking API key provider AI OK');

    // 6. Bot Correction per-session vs global (exact mode tested deterministically)
    const corrSession = await api('/api/corrections', {
      method: 'POST',
      token,
      body: {
        session_id: 'cs-area-1',
        customer_question: 'Berapa harga paket wifi 20 mbps?',
        wrong_answer: 'Rp 300.000',
        correct_answer:
          'Halo Kak, saya Nadia dari LintasJB Group Area Timur. Paket WiFi 20 Mbps Unlimited kami Rp 165.000/bulan.',
        keywords: 'harga, paket, 20 mbps',
        match_mode: 'exact',
      },
    });
    assert.equal(corrSession.status, 201);

    const simArea1 = await api('/api/simulator/chat', {
      method: 'POST',
      token,
      body: {
        sessionId: 'cs-area-1',
        message: 'Berapa harga paket wifi 20 mbps?',
      },
    });
    assert.equal(simArea1.status, 200);
    assert.equal(simArea1.data.mode, 'exact');
    assert.ok(simArea1.data.reply.includes('Rp 165.000/bulan'));

    // Global correction test across both sessions
    const corrGlobal = await api('/api/corrections', {
      method: 'POST',
      token,
      body: {
        session_id: null,
        customer_question: 'Rekening transfer pembayaran resmi LintasJB Group apa?',
        wrong_answer: 'BCA 00000',
        correct_answer:
          'Pembayaran resmi WiFi LintasJB Group hanya melalui BCA 1234567890 a.n. PT LintasJB Group.',
        keywords: 'rekening, transfer, pembayaran resmi',
        match_mode: 'exact',
      },
    });
    assert.equal(corrGlobal.status, 201);

    const simGlobal2 = await api('/api/simulator/chat', {
      method: 'POST',
      token,
      body: {
        sessionId: 'cs-area-2',
        message: 'Rekening transfer pembayaran resmi LintasJB Group apa?',
      },
    });
    assert.equal(simGlobal2.status, 200);
    assert.equal(simGlobal2.data.mode, 'exact');
    assert.ok(simGlobal2.data.reply.includes('1234567890'));
    console.log('✓ 6. Sistem Koreksi Bot AI (khusus sesi & global) via Simulator OK');

    // 7. Knowledge Base CRUD & Overview
    const kbAdd = await api('/api/knowledge', {
      method: 'POST',
      token,
      body: {
        category: 'Promo',
        title: 'Promo Gratis Pasang',
        content: 'Gratis biaya instalasi untuk pemasangan paket 30 Mbps bulan ini.',
        keywords: 'promo, gratis pasang',
        priority: 9,
      },
    });
    assert.equal(kbAdd.status, 201);

    const overview = await api('/api/system/overview', { token });
    assert.equal(overview.status, 200);
    assert.ok(overview.data.sessionsTotal >= 3);
    assert.ok(overview.data.activeCorrections >= 2);
    assert.ok(overview.data.activeKnowledge >= 7);
    console.log('✓ 7. CRUD Knowledge Base & System Overview OK');

    // 8. Time-aware Indonesian greeting context (pagi, siang, sore, malam)
    const morning = getIndonesianTimeContext(new Date('2026-12-11T00:30:00Z'), 'Asia/Jakarta');
    const noon = getIndonesianTimeContext(new Date('2026-12-11T05:30:00Z'), 'Asia/Jakarta');
    const afternoon = getIndonesianTimeContext(new Date('2026-12-11T09:30:00Z'), 'Asia/Jakarta');
    const evening = getIndonesianTimeContext(new Date('2026-12-11T14:30:00Z'), 'Asia/Jakarta');
    assert.equal(morning.greeting, 'Selamat pagi');
    assert.equal(noon.greeting, 'Selamat siang');
    assert.equal(afternoon.greeting, 'Selamat sore');
    assert.equal(evening.greeting, 'Selamat malam');
    console.log('✓ 8. Sapaan ramah sesuai waktu Indonesia (pagi/siang/sore/malam) OK');

    // 9. Incoming media extraction (photo without caption, ephemeral/viewOnce photo, location, document)
    const imgNoCap = extractIncomingPayload({
      message: { imageMessage: { mimetype: 'image/jpeg' } },
    });
    assert.equal(imgNoCap.mediaKind, 'image');
    assert.equal(imgNoCap.text, '[Pelanggan mengirim foto]');

    const imgEphemeral = extractIncomingPayload({
      message: {
        ephemeralMessage: {
          message: {
            viewOnceMessage: {
              message: { imageMessage: { mimetype: 'image/png', caption: 'ini modem saya' } },
            },
          },
        },
      },
    });
    assert.equal(imgEphemeral.mediaKind, 'image');
    assert.equal(imgEphemeral.text, '[Foto dikirim] ini modem saya');

    const locPayload = extractIncomingPayload({
      message: {
        locationMessage: {
          degreesLatitude: -6.2,
          degreesLongitude: 106.8,
          name: 'Rumah Pelanggan',
        },
      },
    });
    assert.equal(locPayload.mediaKind, 'location');
    assert.ok(locPayload.text.includes('-6.2,106.8'));

    const docPayload = extractIncomingPayload({
      message: {
        documentMessage: { fileName: 'bukti-transfer.pdf', mimetype: 'application/pdf' },
      },
    });
    assert.equal(docPayload.mediaKind, 'document');
    assert.ok(docPayload.text.includes('bukti-transfer.pdf'));
    console.log('✓ 9. Ekstraksi foto tanpa caption, ephemeral/viewOnce, lokasi & dokumen OK');

    // 10. Customer name sanitization
    assert.equal(sanitizeCustomerName('.'), '');
    assert.equal(sanitizeCustomerName('...'), '');
    assert.equal(sanitizeCustomerName('138431191613648'), '');
    assert.equal(sanitizeCustomerName('Budi Santoso Pratama'), 'Budi Santoso');
    assert.equal(sanitizeCustomerName('lindaayu'), 'lindaayu');
    console.log('✓ 10. Sanitasi nama pelanggan WhatsApp (cegah "Kak .") OK');

    // 11. Remove "Group" after "LintasJB" in bot replies
    assert.equal(
      cleanReplyBrandText('tim teknisi LintasJB Group ya Kak'),
      'tim teknisi LintasJB ya Kak'
    );
    assert.equal(cleanReplyBrandText('*LINTASJB GROUP*'), '*LintasJB*');
    console.log('✓ 11. Pembersihan kata "Group" pada balasan bot (LintasJB) OK');

    // 12. Verify HTTP headers allow plain HTTP IP access (no upgrade-insecure-requests / HSTS)
    const rootRes = await fetch(`${BASE_URL}/`);
    assert.equal(rootRes.status, 200);
    const csp = rootRes.headers.get('content-security-policy') || '';
    const hsts = rootRes.headers.get('strict-transport-security');
    assert.ok(!csp.includes('upgrade-insecure-requests'));
    assert.equal(hsts, null);
    console.log('✓ 12. Header HTTP aman untuk akses IP publik (tanpa HSTS/upgrade-insecure) OK');

    // 13. Personal-only chat filter (ignore groups, communities, channels, broadcasts)
    assert.equal(isPersonalDirectChat({ remoteJid: '6281234567890@s.whatsapp.net' }), true);
    assert.equal(isPersonalDirectChat({ remoteJid: '138431191613648@lid' }), true);
    assert.equal(isPersonalDirectChat({ remoteJid: '1203630123456789@g.us' }), false);
    assert.equal(
      isPersonalDirectChat({
        remoteJid: '6281234567890@s.whatsapp.net',
        participant: '628999@s.whatsapp.net',
      }),
      false
    );
    assert.equal(isPersonalDirectChat({ remoteJid: '120363000000@newsletter' }), false);
    assert.equal(isPersonalDirectChat({ remoteJid: 'status@broadcast' }), false);
    console.log('✓ 13. Filter wajib chat personal (tolak semua pesan grup/channel/broadcast) OK');

    console.log('\nSEMUA SMOKE TEST LULUS (13/13)!');
  } finally {
    if (serverProc && !serverProc.killed) {
      serverProc.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 800));
    }
    try {
      fs.rmSync(TMP_ROOT, { recursive: true, force: true });
    } catch {
      // ignore transient Windows file lock
    }
    if (stderrBuf.trim()) {
      console.error('SERVER STDERR:\n', stderrBuf);
    }
  }
}

run().catch((err) => {
  console.error('SMOKE TEST GAGAL:', err);
  process.exit(1);
});
