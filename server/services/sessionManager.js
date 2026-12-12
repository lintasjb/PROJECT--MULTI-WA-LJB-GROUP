import fs from 'node:fs';
import path from 'node:path';
import { Boom } from '@hapi/boom';
import pino from 'pino';
import QRCode from 'qrcode';
import * as baileys from '@whiskeysockets/baileys';
import { config, isValidSessionId } from '../config.js';
import { db } from '../db.js';
import { generateReply } from './aiService.js';
import { logger } from './logger.js';

const makeWASocket =
  baileys.default?.default || baileys.default || baileys.makeWASocket;
const {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeCacheableSignalKeyStore,
  Browsers,
  downloadMediaMessage,
} = baileys;

const baileysLogger = pino({ level: 'silent' });
const PROCESSED_TTL_MS = 5 * 60 * 1000;
const COOLDOWN_MS = 2000;
const MAX_IMAGE_BYTES = 6 * 1024 * 1024;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function unwrapMessageContent(rawMsg) {
  let m = rawMsg;
  for (let depth = 0; depth < 5 && m; depth++) {
    if (m.ephemeralMessage?.message) {
      m = m.ephemeralMessage.message;
    } else if (m.viewOnceMessage?.message) {
      m = m.viewOnceMessage.message;
    } else if (m.viewOnceMessageV2?.message) {
      m = m.viewOnceMessageV2.message;
    } else if (m.viewOnceMessageV2Extension?.message) {
      m = m.viewOnceMessageV2Extension.message;
    } else if (m.documentWithCaptionMessage?.message) {
      m = m.documentWithCaptionMessage.message;
    } else if (m.editedMessage?.message) {
      m = m.editedMessage.message;
    } else {
      break;
    }
  }
  return m;
}

export function extractIncomingPayload(msg) {
  const m = unwrapMessageContent(msg?.message);
  if (!m) {
    return { text: '', caption: '', mediaKind: null, mimeType: null, fileName: null };
  }

  if (m.conversation) {
    return { text: m.conversation.trim(), caption: '', mediaKind: null, mimeType: null, fileName: null };
  }
  if (m.extendedTextMessage?.text) {
    return { text: m.extendedTextMessage.text.trim(), caption: '', mediaKind: null, mimeType: null, fileName: null };
  }
  if (m.buttonsResponseMessage?.selectedDisplayText) {
    return { text: m.buttonsResponseMessage.selectedDisplayText.trim(), caption: '', mediaKind: null, mimeType: null, fileName: null };
  }
  if (m.listResponseMessage?.title) {
    return { text: m.listResponseMessage.title.trim(), caption: '', mediaKind: null, mimeType: null, fileName: null };
  }
  if (m.templateButtonReplyMessage?.selectedDisplayText) {
    return { text: m.templateButtonReplyMessage.selectedDisplayText.trim(), caption: '', mediaKind: null, mimeType: null, fileName: null };
  }

  if (m.imageMessage) {
    const caption = (m.imageMessage.caption || '').trim();
    return {
      text: caption ? `[Foto dikirim] ${caption}` : '[Pelanggan mengirim foto]',
      caption,
      mediaKind: 'image',
      mimeType: m.imageMessage.mimetype || 'image/jpeg',
      fileName: null,
    };
  }

  if (m.videoMessage) {
    const caption = (m.videoMessage.caption || '').trim();
    return {
      text: caption ? `[Video dikirim] ${caption}` : '[Pelanggan mengirim video]',
      caption,
      mediaKind: 'video',
      mimeType: m.videoMessage.mimetype || 'video/mp4',
      fileName: null,
    };
  }

  if (m.documentMessage) {
    const caption = (m.documentMessage.caption || '').trim();
    const fileName = (m.documentMessage.fileName || 'dokumen').trim();
    return {
      text: caption
        ? `[Dokumen: ${fileName}] ${caption}`
        : `[Pelanggan mengirim dokumen: ${fileName}]`,
      caption,
      mediaKind: 'document',
      mimeType: m.documentMessage.mimetype || 'application/octet-stream',
      fileName,
    };
  }

  if (m.audioMessage) {
    return {
      text: '[Pelanggan mengirim pesan suara/audio]',
      caption: '',
      mediaKind: 'audio',
      mimeType: m.audioMessage.mimetype || 'audio/ogg',
      fileName: null,
    };
  }

  const loc = m.locationMessage || m.liveLocationMessage;
  if (loc) {
    const lat = loc.degreesLatitude;
    const lng = loc.degreesLongitude;
    const place = [loc.name, loc.address].filter(Boolean).join(', ');
    const coords =
      Number.isFinite(lat) && Number.isFinite(lng) ? `${lat},${lng}` : '';
    const detail = [place, coords].filter(Boolean).join(' • ');
    return {
      text: detail ? `[Pelanggan mengirim lokasi: ${detail}]` : '[Pelanggan mengirim lokasi]',
      caption: '',
      mediaKind: 'location',
      mimeType: null,
      fileName: null,
    };
  }

  return { text: '', caption: '', mediaKind: null, mimeType: null, fileName: null };
}

function getExtFromMime(mimeType) {
  const lower = String(mimeType || '').toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('gif')) return 'gif';
  return 'jpg';
}

export function isPersonalDirectChat(msgKey) {
  const jid = String(msgKey?.remoteJid || '').trim().toLowerCase();
  if (!jid) return false;
  if (
    jid === 'status@broadcast' ||
    jid.endsWith('@g.us') ||
    jid.endsWith('@broadcast') ||
    jid.endsWith('@newsletter')
  ) {
    return false;
  }
  if (msgKey?.participant) {
    return false;
  }
  return jid.endsWith('@s.whatsapp.net') || jid.endsWith('@lid');
}

function formatPhoneFromJid(jid) {
  if (!jid) return '';
  return String(jid).split(':')[0].split('@')[0];
}

function normalizePhoneToJid(input) {
  let digits = String(input || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    digits = `62${digits.slice(1)}`;
  }
  if (String(input).includes('@')) return String(input);
  return `${digits}@s.whatsapp.net`;
}

class SessionManager {
  constructor() {
    this.clients = new Map();
    this.io = null;
    this.processedMessageIds = new Map();
    this.botSentIds = new Map();
    this.senderCooldowns = new Map();
    this.chatQueues = new Map();
    this.pendingBatches = new Map();
    this.watchdogTimer = null;
    this.isShuttingDown = false;
  }

  attachSocketIO(io) {
    this.io = io;
  }

  emit(event, payload) {
    if (this.io) {
      this.io.emit(event, payload);
    }
  }

  getAuthDir(sessionId) {
    if (!isValidSessionId(sessionId)) {
      throw new Error(`Invalid sessionId: ${sessionId}`);
    }
    const resolved = path.resolve(config.sessionsDir, sessionId);
    const parentResolved = path.resolve(config.sessionsDir);
    if (!resolved.startsWith(parentResolved + path.sep)) {
      throw new Error('Path traversal rejected');
    }
    return resolved;
  }

  getLiveState(sessionId) {
    const entry = this.clients.get(sessionId);
    if (!entry) {
      return {
        liveStatus: 'disconnected',
        qrDataUrl: null,
        pairingCode: null,
        reconnectAttempts: 0,
      };
    }
    return {
      liveStatus: entry.status,
      qrDataUrl: entry.qrDataUrl || null,
      pairingCode: entry.pairingCode || null,
      reconnectAttempts: entry.reconnectAttempts || 0,
    };
  }

  updateSessionDbStatus(sessionId, status, extra = {}) {
    const fields = ['status = ?', "updated_at = datetime('now')"];
    const values = [status];

    if (extra.phone_number !== undefined) {
      fields.push('phone_number = ?');
      values.push(extra.phone_number);
    }
    if (extra.auto_start !== undefined) {
      fields.push('auto_start = ?');
      values.push(extra.auto_start ? 1 : 0);
    }
    if (extra.last_connected_at !== undefined) {
      fields.push('last_connected_at = ?');
      values.push(extra.last_connected_at);
    }

    values.push(sessionId);
    db.prepare(`UPDATE sessions SET ${fields.join(', ')} WHERE id = ?`).run(...values);
  }

  async bootAllAutoStartSessions() {
    this.startWatchdog();
    const sessions = db
      .prepare('SELECT id FROM sessions WHERE auto_start = 1 ORDER BY created_at ASC')
      .all();

    if (sessions.length === 0) {
      logger.info('WA', 'Tidak ada sesi auto-start yang aktif saat boot.');
      return;
    }

    logger.info('WA', `Menyalakan ${sessions.length} sesi WhatsApp auto-start...`);
    for (const s of sessions) {
      if (this.isShuttingDown) break;
      try {
        await this.startSession(s.id);
      } catch (err) {
        logger.error('WA', `Gagal auto-start sesi ${s.id}: ${err.message}`);
      }
      await sleep(2000);
    }
  }

  startWatchdog() {
    if (this.watchdogTimer) clearInterval(this.watchdogTimer);
    this.watchdogTimer = setInterval(() => {
      const now = Date.now();

      for (const [id, ts] of this.processedMessageIds.entries()) {
        if (now - ts > PROCESSED_TTL_MS) this.processedMessageIds.delete(id);
      }
      for (const [id, ts] of this.botSentIds.entries()) {
        if (now - ts > PROCESSED_TTL_MS) this.botSentIds.delete(id);
      }
      for (const [key, ts] of this.senderCooldowns.entries()) {
        if (now - ts > 60000) this.senderCooldowns.delete(key);
      }

      for (const [sessionId, entry] of this.clients.entries()) {
        if (
          entry.status === 'connecting' &&
          entry.connectingSince &&
          now - entry.connectingSince > 120000 &&
          !entry.qrDataUrl
        ) {
          logger.warn('WA', `Watchdog mendeteksi sesi ${sessionId} stuck connecting >120s. Restart...`);
          this.restartSession(sessionId).catch((err) => {
            logger.error('WA', `Watchdog gagal restart ${sessionId}: ${err.message}`);
          });
        }
      }
    }, 60000);
  }

  async startSession(sessionId) {
    if (!isValidSessionId(sessionId)) {
      throw new Error('ID sesi tidak valid');
    }

    const sessionRow = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!sessionRow) {
      throw new Error(`Sesi "${sessionId}" tidak ditemukan di database`);
    }

    const existing = this.clients.get(sessionId);
    if (existing && (existing.status === 'connected' || existing.status === 'connecting' || existing.status === 'qr')) {
      return this.getLiveState(sessionId);
    }

    if (existing?.reconnectTimer) {
      clearTimeout(existing.reconnectTimer);
    }

    const authDir = this.getAuthDir(sessionId);
    fs.mkdirSync(authDir, { recursive: true });

    const entry = {
      sock: null,
      status: 'connecting',
      qrDataUrl: null,
      pairingCode: null,
      reconnectAttempts: existing?.reconnectAttempts || 0,
      reconnectTimer: null,
      connectingSince: Date.now(),
      manualStop: false,
    };
    this.clients.set(sessionId, entry);
    this.updateSessionDbStatus(sessionId, 'connecting');
    this.emit('session:status', { sessionId, status: 'connecting' });

    try {
      const { state, saveCreds } = await useMultiFileAuthState(authDir);
      let version;
      try {
        const fetched = await fetchLatestBaileysVersion();
        version = fetched.version;
      } catch {
        version = undefined;
      }

      const sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
        },
        logger: baileysLogger,
        browser: Browsers.ubuntu('Chrome'),
        printQRInTerminal: false,
        syncFullHistory: false,
        markOnlineOnConnect: false,
        defaultQueryTimeoutMs: 60000,
        connectTimeoutMs: 60000,
        keepAliveIntervalMs: 25000,
      });

      entry.sock = sock;

      sock.ev.on('creds.update', saveCreds);

      sock.ev.on('connection.update', async (update) => {
        const currentEntry = this.clients.get(sessionId);
        if (!currentEntry || currentEntry.sock !== sock) return;

        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          try {
            const qrDataUrl = await QRCode.toDataURL(qr, {
              width: 300,
              margin: 2,
              color: { dark: '#0f172a', light: '#ffffff' },
            });
            currentEntry.status = 'qr';
            currentEntry.qrDataUrl = qrDataUrl;
            currentEntry.connectingSince = null;
            this.updateSessionDbStatus(sessionId, 'qr');
            this.emit('session:qr', { sessionId, qrDataUrl });
            this.emit('session:status', { sessionId, status: 'qr' });
          } catch (err) {
            logger.error('WA', `Gagal render QR sesi ${sessionId}: ${err.message}`);
          }
        }

        if (connection === 'open') {
          const phoneNumber = formatPhoneFromJid(sock.user?.id);
          currentEntry.status = 'connected';
          currentEntry.qrDataUrl = null;
          currentEntry.pairingCode = null;
          currentEntry.reconnectAttempts = 0;
          currentEntry.connectingSince = null;

          this.updateSessionDbStatus(sessionId, 'connected', {
            phone_number: phoneNumber,
            auto_start: true,
            last_connected_at: new Date().toISOString(),
          });

          this.emit('session:status', {
            sessionId,
            status: 'connected',
            phoneNumber,
          });
          logger.info('WA', `Sesi ${sessionId} terhubung (${phoneNumber || 'unknown'})`);
        }

        if (connection === 'close') {
          const statusCode = new Boom(lastDisconnect?.error)?.output?.statusCode;
          const loggedOut =
            statusCode === DisconnectReason.loggedOut || statusCode === 401;

          currentEntry.qrDataUrl = null;
          currentEntry.connectingSince = null;

          if (currentEntry.manualStop || this.isShuttingDown) {
            currentEntry.status = 'disconnected';
            this.updateSessionDbStatus(sessionId, 'disconnected');
            this.emit('session:status', { sessionId, status: 'disconnected' });
            return;
          }

          if (loggedOut) {
            currentEntry.status = 'logged_out';
            this.updateSessionDbStatus(sessionId, 'logged_out', { auto_start: false });
            this.emit('session:status', { sessionId, status: 'logged_out' });
            logger.warn('WA', `Sesi ${sessionId} logout dari perangkat (kode ${statusCode}).`);
            return;
          }

          currentEntry.status = 'reconnecting';
          this.updateSessionDbStatus(sessionId, 'reconnecting');
          this.emit('session:status', { sessionId, status: 'reconnecting' });

          const attempts = currentEntry.reconnectAttempts || 0;
          const delayMs = Math.min(3000 * Math.pow(2, attempts), 60000);
          currentEntry.reconnectAttempts = attempts + 1;

          logger.warn(
            'WA',
            `Koneksi sesi ${sessionId} terputus (kode ${statusCode || '?'}). Reconnect dalam ${Math.round(
              delayMs / 1000
            )}s...`
          );

          currentEntry.reconnectTimer = setTimeout(() => {
            if (!this.isShuttingDown && !currentEntry.manualStop) {
              this.clients.delete(sessionId);
              this.startSession(sessionId).catch((err) => {
                logger.error('WA', `Gagal reconnect ${sessionId}: ${err.message}`);
              });
            }
          }, delayMs);
        }
      });

      sock.ev.on('messages.upsert', async ({ messages, type }) => {
        if (type !== 'notify' || !Array.isArray(messages)) return;
        for (const msg of messages) {
          this.handleIncomingMessage(sessionId, sock, msg).catch((err) => {
            logger.error('WA', `Error proses pesan di ${sessionId}: ${err.message}`);
          });
        }
      });

      return this.getLiveState(sessionId);
    } catch (err) {
      entry.status = 'error';
      this.updateSessionDbStatus(sessionId, 'error');
      this.emit('session:status', { sessionId, status: 'error', error: err.message });
      logger.error('WA', `Gagal inisialisasi socket ${sessionId}: ${err.message}`);
      throw err;
    }
  }

  async handleIncomingMessage(sessionId, sock, msg) {
    if (!msg?.key || !msg.message) return;
    if (!isPersonalDirectChat(msg.key)) {
      return;
    }
    const remoteJid = msg.key.remoteJid;

    const waMsgId = msg.key.id;
    if (waMsgId) {
      const dedupeKey = `${sessionId}:${waMsgId}`;
      if (this.processedMessageIds.has(dedupeKey)) return;
      this.processedMessageIds.set(dedupeKey, Date.now());
    }

    // Ignore old history messages (> 180 seconds old)
    const msgTs = Number(msg.messageTimestamp || 0);
    if (msgTs > 0 && Date.now() / 1000 - msgTs > 180) {
      return;
    }

    const payload = extractIncomingPayload(msg);
    if (!payload.text && !payload.mediaKind) return;
    const text = payload.text;

    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session) return;

    const contactName = msg.pushName || formatPhoneFromJid(remoteJid);

    // Handle message sent from owner's own phone
    if (msg.key.fromMe) {
      if (waMsgId && this.botSentIds.has(`${sessionId}:${waMsgId}`)) {
        return;
      }

      const takeoverMins = Number(session.human_takeover_minutes ?? 30);
      const pausedUntil =
        takeoverMins > 0
          ? new Date(Date.now() + takeoverMins * 60 * 1000).toISOString()
          : null;

      this.saveMessage({
        sessionId,
        remoteJid,
        contactName,
        senderType: 'admin',
        text,
        waMessageId: waMsgId,
        pausedUntil,
        resetUnread: true,
      });
      return;
    }

    let mediaPath = null;
    let mediaType = null;
    let imageAttachment = null;

    if (payload.mediaKind === 'image') {
      try {
        const buffer = await downloadMediaMessage(
          msg,
          'buffer',
          {},
          {
            logger: baileysLogger,
            reuploadRequest: sock.updateMediaMessage,
          }
        );

        if (Buffer.isBuffer(buffer) && buffer.length > 0) {
          if (buffer.length <= MAX_IMAGE_BYTES) {
            const mediaDir = path.join(config.dataDir, 'media', sessionId);
            fs.mkdirSync(mediaDir, { recursive: true });
            const safeId = String(waMsgId || Date.now()).replace(/[^a-zA-Z0-9_-]/g, '');
            const ext = getExtFromMime(payload.mimeType);
            const filename = `${Date.now()}-${safeId}.${ext}`;
            fs.writeFileSync(path.join(mediaDir, filename), buffer);

            mediaPath = `${sessionId}/${filename}`;
            mediaType = payload.mimeType || 'image/jpeg';
            imageAttachment = {
              mimeType: mediaType,
              base64: buffer.toString('base64'),
            };
            logger.info('WA', `[${sessionId}] Foto pelanggan diunduh (${Math.round(buffer.length / 1024)} KB) -> ${mediaPath}`);
          } else {
            logger.warn('WA', `[${sessionId}] Ukuran foto terlalu besar (${buffer.length} bytes), dilewati analisis visual.`);
          }
        }
      } catch (err) {
        logger.warn('WA', `[${sessionId}] Gagal mengunduh foto pelanggan: ${err.message}`);
      }
    }

    // Save customer message immediately so Inbox updates in real-time
    const savedCustomerMsg = this.saveMessage({
      sessionId,
      remoteJid,
      contactName,
      senderType: 'customer',
      text,
      waMessageId: waMsgId,
      mediaPath,
      mediaType,
      incrementUnread: true,
    });

    if (session.bot_enabled !== 1) return;

    // Debounce consecutive messages/photos from the same customer (3s) so AI gives 1 natural unified reply
    const batchKey = `${sessionId}:${remoteJid}`;
    let batch = this.pendingBatches.get(batchKey);
    if (!batch) {
      batch = {
        timer: null,
        sock,
        contactName,
        items: [],
      };
      this.pendingBatches.set(batchKey, batch);
    }

    batch.sock = sock;
    batch.contactName = contactName;
    batch.items.push({
      text,
      msgKey: msg.key,
      savedCustomerMsgId: savedCustomerMsg.id,
      imageAttachment,
    });

    if (batch.timer) clearTimeout(batch.timer);
    batch.timer = setTimeout(() => {
      const readyBatch = this.pendingBatches.get(batchKey);
      this.pendingBatches.delete(batchKey);
      if (!readyBatch || readyBatch.items.length === 0 || this.isShuttingDown) return;

      const prev = this.chatQueues.get(batchKey) || Promise.resolve();
      const next = prev
        .then(() =>
          this.processCustomerBatch({
            sessionId,
            remoteJid,
            batch: readyBatch,
          })
        )
        .catch((err) => {
          logger.error('WA', `Queue error ${batchKey}: ${err.message}`);
        })
        .finally(() => {
          if (this.chatQueues.get(batchKey) === next) {
            this.chatQueues.delete(batchKey);
          }
        });

      this.chatQueues.set(batchKey, next);
    }, 3000);
  }

  async processCustomerBatch({ sessionId, remoteJid, batch }) {
    if (!isPersonalDirectChat({ remoteJid })) return;
    const { sock, contactName, items } = batch;
    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    if (!session || session.bot_enabled !== 1) return;

    const chatState = db
      .prepare('SELECT bot_paused_until FROM chat_states WHERE session_id = ? AND remote_jid = ?')
      .get(sessionId, remoteJid);

    if (chatState?.bot_paused_until) {
      const pauseTime = new Date(chatState.bot_paused_until).getTime();
      if (Number.isFinite(pauseTime) && pauseTime > Date.now()) {
        return;
      }
    }

    const cooldownKey = `${sessionId}:${remoteJid}`;
    const lastReplyAt = this.senderCooldowns.get(cooldownKey) || 0;
    if (Date.now() - lastReplyAt < COOLDOWN_MS) {
      await sleep(COOLDOWN_MS);
    }

    // Mark customer messages as read naturally (blue tick)
    const msgKeys = items.map((i) => i.msgKey).filter(Boolean);
    if (msgKeys.length > 0) {
      try {
        await sock.readMessages(msgKeys);
      } catch {
        // ignore read receipt failure
      }
    }

    const combinedText = items.map((i) => i.text).join('\n');
    const latestImage =
      [...items].reverse().find((i) => i.imageAttachment)?.imageAttachment || null;
    const lastItem = items[items.length - 1];

    const aiResult = await generateReply({
      session,
      remoteJid,
      userMessage: combinedText,
      contactName,
      imageAttachment: latestImage,
    });

    const baseDelay = Math.max(300, Math.min(8000, Number(session.reply_delay_ms) || 1200));
    const typingMs = Math.min(6000, Math.max(baseDelay, 1200 + aiResult.reply.length * 18));
    const jitter = Math.floor(Math.random() * 500);

    try {
      await sock.sendPresenceUpdate('composing', remoteJid);
    } catch {
      // ignore presence error
    }
    await sleep(typingMs + jitter);
    try {
      await sock.sendPresenceUpdate('paused', remoteJid);
    } catch {
      // ignore presence error
    }

    const liveEntry = this.clients.get(sessionId);
    if (!liveEntry || liveEntry.sock !== sock || liveEntry.status !== 'connected') {
      logger.warn('WA', `Batal kirim balasan AI di ${sessionId}: koneksi terputus.`);
      return;
    }

    const sent = await sock.sendMessage(remoteJid, { text: aiResult.reply });
    const sentId = sent?.key?.id || null;
    if (sentId) {
      this.botSentIds.set(`${sessionId}:${sentId}`, Date.now());
    }
    this.senderCooldowns.set(cooldownKey, Date.now());

    this.saveMessage({
      sessionId,
      remoteJid,
      contactName,
      senderType: 'bot',
      text: aiResult.reply,
      waMessageId: sentId,
      aiProviderUsed: aiResult.providerUsed,
      aiModelUsed: aiResult.modelUsed,
      matchedCorrectionId: aiResult.matchedCorrectionIds?.[0] || null,
      replyToMessageId: lastItem.savedCustomerMsgId,
    });

    logger.info(
      'AI-WA',
      `[${sessionId}/${session.bot_name}] balas ${formatPhoneFromJid(remoteJid)} via ${aiResult.providerUsed} (${aiResult.latencyMs}ms)`
    );
  }

  saveMessage({
    sessionId,
    remoteJid,
    contactName = '',
    senderType,
    text,
    waMessageId = null,
    aiProviderUsed = null,
    aiModelUsed = null,
    matchedCorrectionId = null,
    replyToMessageId = null,
    mediaPath = null,
    mediaType = null,
    pausedUntil = undefined,
    incrementUnread = false,
    resetUnread = false,
  }) {
    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO messages (
          session_id, remote_jid, contact_name, sender_type, message_text,
          wa_message_id, ai_provider_used, ai_model_used, matched_correction_id, reply_to_message_id,
          media_path, media_type, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        sessionId,
        remoteJid,
        contactName,
        senderType,
        text,
        waMessageId,
        aiProviderUsed,
        aiModelUsed,
        matchedCorrectionId,
        replyToMessageId,
        mediaPath,
        mediaType,
        nowIso
      );

    const existingState = db
      .prepare('SELECT * FROM chat_states WHERE session_id = ? AND remote_jid = ?')
      .get(sessionId, remoteJid);

    const nextUnread = resetUnread
      ? 0
      : incrementUnread
      ? (existingState?.unread_count || 0) + 1
      : existingState?.unread_count || 0;

    const nextPause =
      pausedUntil !== undefined ? pausedUntil : existingState?.bot_paused_until || null;

    db.prepare(
      `INSERT INTO chat_states (session_id, remote_jid, contact_name, bot_paused_until, last_message_at, unread_count)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(session_id, remote_jid) DO UPDATE SET
         contact_name = CASE WHEN excluded.contact_name != '' THEN excluded.contact_name ELSE chat_states.contact_name END,
         bot_paused_until = excluded.bot_paused_until,
         last_message_at = excluded.last_message_at,
         unread_count = excluded.unread_count`
    ).run(sessionId, remoteJid, contactName, nextPause, nowIso, nextUnread);

    const saved = db
      .prepare('SELECT * FROM messages WHERE id = ?')
      .get(info.lastInsertRowid);

    this.emit('message:new', {
      sessionId,
      remoteJid,
      message: saved,
    });

    return saved;
  }

  async requestPairingCode(sessionId, phoneNumber) {
    const digits = String(phoneNumber || '').replace(/\D/g, '');
    if (digits.length < 8 || digits.length > 16) {
      throw new Error('Nomor HP tidak valid. Gunakan format internasional misal 6281234567890');
    }

    let entry = this.clients.get(sessionId);
    if (!entry || !entry.sock || entry.status === 'disconnected' || entry.status === 'logged_out') {
      await this.startSession(sessionId);
      await sleep(2500);
      entry = this.clients.get(sessionId);
    }

    if (!entry?.sock) {
      throw new Error('Socket WhatsApp belum siap. Coba lagi sebentar.');
    }
    if (entry.status === 'connected') {
      throw new Error('Sesi ini sudah terhubung ke WhatsApp.');
    }

    const code = await entry.sock.requestPairingCode(digits);
    entry.pairingCode = code;
    this.emit('session:pairing', { sessionId, pairingCode: code });
    return code;
  }

  async stopSession(sessionId, { logout = false, clearAuth = false } = {}) {
    const entry = this.clients.get(sessionId);
    if (entry) {
      entry.manualStop = true;
      if (entry.reconnectTimer) {
        clearTimeout(entry.reconnectTimer);
        entry.reconnectTimer = null;
      }
      if (entry.sock) {
        try {
          if (logout) {
            await entry.sock.logout();
          } else {
            entry.sock.end(new Error('Stopped by admin'));
          }
        } catch {
          // ignore close error
        }
      }
      this.clients.delete(sessionId);
    }

    if (clearAuth) {
      const authDir = this.getAuthDir(sessionId);
      fs.rmSync(authDir, { recursive: true, force: true });
      this.updateSessionDbStatus(sessionId, 'disconnected', {
        phone_number: null,
        auto_start: false,
      });
    } else {
      this.updateSessionDbStatus(sessionId, 'disconnected');
    }

    this.emit('session:status', { sessionId, status: 'disconnected' });
  }

  async restartSession(sessionId) {
    await this.stopSession(sessionId, { logout: false, clearAuth: false });
    await sleep(800);
    return await this.startSession(sessionId);
  }

  async sendManualMessage(sessionId, targetInput, text, { pauseBot = true } = {}) {
    const entry = this.clients.get(sessionId);
    if (!entry?.sock || entry.status !== 'connected') {
      throw new Error(`Sesi "${sessionId}" belum terhubung ke WhatsApp.`);
    }

    const remoteJid = normalizePhoneToJid(targetInput);
    if (!remoteJid) {
      throw new Error('Nomor tujuan / JID tidak valid');
    }

    const session = db.prepare('SELECT * FROM sessions WHERE id = ?').get(sessionId);
    const sent = await entry.sock.sendMessage(remoteJid, { text: String(text) });
    const sentId = sent?.key?.id || null;
    if (sentId) {
      this.botSentIds.set(`${sessionId}:${sentId}`, Date.now());
    }

    let pausedUntil;
    if (pauseBot && session) {
      const mins = Number(session.human_takeover_minutes ?? 30);
      if (mins > 0) {
        pausedUntil = new Date(Date.now() + mins * 60 * 1000).toISOString();
      }
    }

    return this.saveMessage({
      sessionId,
      remoteJid,
      contactName: formatPhoneFromJid(remoteJid),
      senderType: 'admin',
      text: String(text),
      waMessageId: sentId,
      pausedUntil,
      resetUnread: true,
    });
  }

  async shutdownAll() {
    this.isShuttingDown = true;
    if (this.watchdogTimer) {
      clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }

    for (const batch of this.pendingBatches.values()) {
      if (batch.timer) clearTimeout(batch.timer);
    }
    this.pendingBatches.clear();

    const ids = Array.from(this.clients.keys());
    for (const id of ids) {
      try {
        await this.stopSession(id, { logout: false, clearAuth: false });
      } catch {
        // ignore
      }
    }
    logger.info('WA', 'Semua sesi WhatsApp ditutup dengan rapi.');
  }
}

export const sessionManager = new SessionManager();
