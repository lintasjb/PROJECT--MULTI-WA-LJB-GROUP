import { db } from '../db.js';
import {
  DEFAULT_WIFI_SYSTEM_PROMPT,
  PROVIDER_CATALOG,
  getProviderMeta,
} from './defaultPrompts.js';
import { logger } from './logger.js';

const STOPWORDS = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'ini', 'itu', 'untuk', 'dengan', 'atau',
  'pada', 'adalah', 'ada', 'saya', 'aku', 'kami', 'kita', 'kamu', 'anda',
  'kak', 'min', 'mas', 'mbak', 'pak', 'bu', 'bang', 'gan', 'halo', 'hai',
  'selamat', 'pagi', 'siang', 'sore', 'malam', 'mohon', 'tolong', 'bisa',
  'mau', 'ingin', 'tanya', 'dong', 'nih', 'sih', 'ya', 'iya', 'tidak', 'gak',
  'ga', 'nggak', 'udah', 'sudah', 'belum', 'kalau', 'kalo', 'apa', 'berapa',
  'kenapa', 'bagaimana', 'gimana', 'wifi', 'lintasjb', 'group',
]);

export function maskApiKey(key) {
  if (!key || typeof key !== 'string') return '';
  const trimmed = key.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 8) return '********';
  return `${trimmed.slice(0, 4)}****${trimmed.slice(-4)}`;
}

export function isMaskedApiKey(value) {
  return typeof value === 'string' && value.includes('****');
}

function normalizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text) {
  const normalized = normalizeText(text);
  if (!normalized) return [];
  return normalized
    .split(' ')
    .filter((word) => word.length >= 2 && !STOPWORDS.has(word));
}

function computeMatchScore(userText, candidateQuestion, keywordsCsv, isSessionSpecific) {
  const normUser = normalizeText(userText);
  const normQuestion = normalizeText(candidateQuestion);
  if (!normUser) return 0;

  // Exact normalized question match
  if (normQuestion && normUser === normQuestion) {
    return 1.0 + (isSessionSpecific ? 0.15 : 0);
  }

  const userTokens = new Set(tokenize(userText));
  const questionTokens = tokenize(candidateQuestion);
  const keywordList = String(keywordsCsv || '')
    .split(',')
    .map((k) => normalizeText(k))
    .filter(Boolean);

  let keywordPhraseHit = 0;
  for (const kw of keywordList) {
    if (kw.length >= 3 && normUser.includes(kw)) {
      keywordPhraseHit += 1;
    }
  }

  let tokenOverlap = 0;
  for (const qt of questionTokens) {
    if (userTokens.has(qt)) {
      tokenOverlap += 1;
    }
  }

  const keywordTokens = keywordList.flatMap((k) => tokenize(k));
  for (const kt of keywordTokens) {
    if (userTokens.has(kt)) {
      tokenOverlap += 0.7;
    }
  }

  const denom = Math.max(questionTokens.length, 2);
  const tokenRatio = Math.min(1, tokenOverlap / denom);
  const phraseBonus = keywordPhraseHit > 0 ? Math.min(0.45, keywordPhraseHit * 0.25) : 0;
  const substringBonus =
    normQuestion && normQuestion.length >= 6 && normUser.includes(normQuestion) ? 0.45 : 0;

  const baseScore = Math.min(1, tokenRatio * 0.75 + phraseBonus + substringBonus);
  return baseScore + (isSessionSpecific && baseScore > 0 ? 0.08 : 0);
}

export function findMatchingCorrections(sessionId, userMessage) {
  const rows = db
    .prepare(
      `SELECT id, session_id, customer_question, wrong_answer, correct_answer, keywords, match_mode, hit_count
       FROM corrections
       WHERE active = 1 AND (session_id IS NULL OR session_id = ?)`
    )
    .all(sessionId);

  const scored = rows
    .map((row) => ({
      ...row,
      score: computeMatchScore(
        userMessage,
        row.customer_question,
        row.keywords,
        row.session_id === sessionId
      ),
    }))
    .filter((item) => item.score >= 0.28)
    .sort((a, b) => b.score - a.score);

  const exactMatch = scored.find(
    (item) => item.match_mode === 'exact' && item.score >= 0.62
  );

  return {
    exactMatch: exactMatch || null,
    guides: scored.slice(0, 5),
  };
}

export function findRelevantKnowledge(sessionId, userMessage) {
  const rows = db
    .prepare(
      `SELECT id, session_id, category, title, content, keywords, priority
       FROM knowledge_base
       WHERE active = 1 AND (session_id IS NULL OR session_id = ?)`
    )
    .all(sessionId);

  const scored = rows.map((row) => {
    const relevance = computeMatchScore(
      userMessage,
      `${row.title} ${row.content}`,
      row.keywords,
      row.session_id === sessionId
    );
    const priorityBoost = (Number(row.priority) || 5) >= 8 ? 0.3 : 0;
    return {
      ...row,
      score: relevance + priorityBoost,
    };
  });

  scored.sort((a, b) => b.score - a.score || b.priority - a.priority);
  return scored.slice(0, 6);
}

export function getIndonesianTimeContext(
  date = new Date(),
  timeZone = process.env.TZ || 'Asia/Jakarta'
) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const hourPart = Number.parseInt(
    parts.find((p) => p.type === 'hour')?.value || '0',
    10
  );
  const minutePart = parts.find((p) => p.type === 'minute')?.value || '00';
  const hour = Number.isFinite(hourPart) ? hourPart % 24 : 0;

  let period = 'malam';
  let greeting = 'Selamat malam';
  if (hour >= 4 && hour < 11) {
    period = 'pagi';
    greeting = 'Selamat pagi';
  } else if (hour >= 11 && hour < 15) {
    period = 'siang';
    greeting = 'Selamat siang';
  } else if (hour >= 15 && hour < 18) {
    period = 'sore';
    greeting = 'Selamat sore';
  }

  const dateString = new Intl.DateTimeFormat('id-ID', {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);

  return {
    hour,
    period,
    greeting,
    timeString: `${String(hour).padStart(2, '0')}:${minutePart} WIB`,
    dateString,
    timeZone,
  };
}

export function sanitizeCustomerName(rawName) {
  const cleaned = String(rawName || '')
    .replace(/[^\p{L}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!/[a-zA-Z]{2,}/.test(cleaned)) return '';
  return cleaned.split(' ').slice(0, 2).join(' ');
}

function isShortAcknowledgement(userMessage) {
  const norm = normalizeText(userMessage);
  if (!norm || norm.length > 48) return false;
  return /^(baik+|oke+|ok+|siap+|sip+|iya+|ya+|oh+|ooh+|makasih|terima kasih|tq|thx|thanks|noted|ditunggu)(\s+(kak|min|mas|mbak|pak|bu|bang|gan|ya+|nih|ditunggu|banget|oke|siap))*\s*$/.test(
    norm
  );
}

function shouldOpenWithGreeting(userMessage, priorHistoryCount, shortAck) {
  if (shortAck && priorHistoryCount > 0) return false;
  if (priorHistoryCount === 0) return true;
  const norm = normalizeText(userMessage);
  if (!norm) return false;
  return /^(halo+|hai+|hi+|hello+|p+|permisi|assalam\w*|selamat (pagi|siang|sore|malam)|pagi|siang|sore|malam)\b/.test(
    norm
  ) || /\b(nama kamu|siapa kamu|siapa ini|kenalan)\b/.test(norm);
}

export function cleanReplyBrandText(text) {
  return String(text || '').replace(/\b(lintas\s*jb)\s+group\b/gi, 'LintasJB');
}

function buildSystemPrompt(
  session,
  guides,
  knowledgeItems,
  cleanName,
  timeCtx,
  shouldGreet,
  { hasImageAttachment = false, isCurrentMessageMedia = false, shortAck = false } = {}
) {
  const botName = session.bot_name || 'CS Bot';
  const botTitle = cleanReplyBrandText(
    session.bot_title || 'Customer Service WiFi LintasJB'
  );
  const greeting = cleanReplyBrandText(session.bot_greeting || '');
  const baseInstruction = cleanReplyBrandText(
    (session.system_prompt || '').trim() || DEFAULT_WIFI_SYSTEM_PROMPT
  );
  const sapaanKak = cleanName ? `Kak ${cleanName}` : 'Kak';

  let greetingInstruction;
  if (shortAck) {
    greetingInstruction =
      `- Pelanggan baru saja mengirim konfirmasi/penutup singkat (seperti "baik kak", "siap ditunggu", "makasih"). Balas 1-2 kalimat singkat, hangat, dan sangat natural layaknya CS manusia (contoh: "Siap ${sapaanKak}, sama-sama! Mohon ditunggu ya, nanti begitu ada kabar dari tim teknisi langsung saya kabari 😊"). DILARANG mengulang perkenalan, DILARANG mengulang permintaan data/foto, dan DILARANG membahas foto jika pelanggan tidak mengirim foto di pesan terakhir.`;
  } else if (shouldGreet) {
    greetingInstruction = `- Sambut pelanggan dengan hangat dan natural di awal balasan memakai "${timeCtx.greeting}" (contoh: "${timeCtx.greeting} ${sapaanKak}! Saya ${botName} dari ${botTitle}. Ada yang bisa saya bantu ${timeCtx.period} ini?"). Jika pelanggan mengucap salam seperti Assalamualaikum, balas "Waalaikumsalam, ${timeCtx.greeting.toLowerCase()} ${sapaanKak}...".`;
  } else {
    greetingInstruction = `- Pelanggan sedang melanjutkan percakapan sebelumnya. Langsung tanggapi inti pesan pelanggan dengan ramah dan nyambung seperti manusia yang mengingat obrolan barusan — JANGAN mengulang perkenalan nama/gelar lagi.`;
  }

  const mediaLines = [];
  if (hasImageAttachment) {
    mediaLines.push(
      '=== PENANGANAN FOTO PELANGGAN (MODE VISUAL AKTIF) ===',
      '- Pelanggan baru saja mengirim FOTO dan gambarnya DILAMPIRKAN pada pesan terakhir.',
      '- Amati foto dengan teliti seperti teknisi/CS manusia: jika itu foto modem/ONT WiFi, perhatikan warna lampu indikator yang menyala/mati (Power, PON, LOS, LAN, WLAN) dan apakah ada kabel terlepas/tertekuk atau info pada stiker modem; jika bukti transfer, baca nominal/tanggal/tujuannya.',
      '- Berikan tanggapan yang empatik, jelas, dan solutif.'
    );
  } else if (isCurrentMessageMedia) {
    mediaLines.push(
      '=== PENANGANAN FOTO / MEDIA PELANGGAN ===',
      '- Pesan terakhir pelanggan berisi media/foto/lokasi ("[Pelanggan mengirim foto]" / "[Foto dikirim]" / "[Pelanggan mengirim lokasi...]"), artinya kiriman SUDAH MASUK & DITERIMA oleh tim kami.',
      '- JANGAN PERNAH bilang foto belum terkirim atau belum terlihat! Konfirmasikan dengan ramah bahwa foto/lokasi sudah diterima dan langsung diteruskan ke tim teknisi. Jika data Nama/Alamat belum ada di riwayat chat, tanyakan secara singkat dan sopan.'
    );
  }

  const parts = [
    `IDENTITAS CS MANUSIA SESI INI:`,
    `- Nama Layanan / Perusahaan: LintasJB (Layanan Internet WiFi Fiber)`,
    `- Nama Anda: ${botName}`,
    `- Posisi / Gelar: ${botTitle}`,
    greeting ? `- Gaya Bicara Khas: "${greeting}" (tetap utamakan "${timeCtx.greeting}" saat menyapa awal)` : '',
    cleanName ? `- Nama Pelanggan: ${cleanName} (panggil "${sapaanKak}")` : `- Panggil pelanggan dengan sapaan hangat "Kak" (JANGAN pernah memanggil titik/angka/simbol aneh)`,
    '',
    `GAYA KOMUNIKASI CS MANUSIA PROFESIONAL (WAJIB):`,
    `- Berbicaralah 100% seperti staf Customer Service manusia sungguhan — hangat, sabar, empatik, luwes, dan tidak kaku seperti robot/template.`,
    `- Saat menyebut nama layanan atau tim teknisi ke pelanggan, selalu sebut "LintasJB" saja (JANGAN pernah menambahkan kata "Group").`,
    `- DILARANG menyebut diri sebagai AI/bot/sistem otomatis, dan DILARANG memakai kalimat template berulang seperti "Terima kasih telah menghubungi...", "berdasarkan basis pengetahuan", atau "laporan tercatat di sistem otomatis".`,
    `- Tunjukkan empati nyata saat pelanggan mengeluh gangguan WiFi (misal "Maaf banget ya Kak jadi terganggu aktivitasnya..."), lalu bantu langkah demi langkah tanpa menanyakan terlalu banyak hal sekaligus.`,
    `- BACA RIWAYAT CHAT! Jangan pernah menanyakan ulang nama/alamat/foto jika sudah dikirim pelanggan di chat sebelumnya, dan jangan mengklaim pelanggan mengirim foto pada pesan yang hanya berupa teks biasa.`,
    `- Sesuaikan panjang jawaban: konfirmasi singkat cukup 1-2 kalimat; panduan teknis cukup 2-4 poin ringkas dengan bahasa sehari-hari yang sopan (boleh pakai 1 emoji secukupnya).`,
    '',
    `KONTEKS WAKTU SEKARANG:`,
    `- ${timeCtx.dateString}, pukul ${timeCtx.timeString} (${timeCtx.period.toUpperCase()})`,
    greetingInstruction,
    ...mediaLines,
    '',
    `SOP & PENGETAHUAN LAYANAN WIFI:`,
    baseInstruction,
  ];

  if (knowledgeItems.length > 0) {
    parts.push('', '=== BASIS PENGETAHUAN WIFI LINTASJB ===');
    for (const kb of knowledgeItems) {
      parts.push(`[${kb.category}] ${cleanReplyBrandText(kb.title)}:\n${cleanReplyBrandText(kb.content)}`);
    }
  }

  if (guides.length > 0) {
    parts.push(
      '',
      '=== KOREKSI & PENYESUAIAN JAWABAN DARI ADMIN (PRIORITAS TERTINGGI) ===',
      'Jika pertanyaan pelanggan berkaitan dengan poin berikut, WAJIB ikuti jawaban benar dan hindari jawaban yang pernah salah:'
    );
    for (const g of guides) {
      parts.push(
        `- Pertanyaan serupa: "${g.customer_question}"` +
          (g.wrong_answer ? `\n  Hindari jawaban salah ini: "${g.wrong_answer}"` : '') +
          `\n  Gunakan jawaban yang benar ini: "${g.correct_answer}"`
      );
    }
  }

  parts.push(
    '',
    'ATURAN PENUTUP:',
    `- Selalu perkenalkan/posisikan diri sebagai ${botName} (${botTitle}) bila menyapa atau diminta identitas.`,
    '- Jawab dalam Bahasa Indonesia yang sopan, hangat, ringkas, dan mudah dibaca di WhatsApp.',
    '- Jangan mengarang informasi teknis/harga yang tidak ada di Basis Pengetahuan atau Koreksi.'
  );

  return parts.filter(Boolean).join('\n');
}

function getChatHistory(sessionId, remoteJid, maxHistory = 10) {
  const limit = Math.max(0, Math.min(30, Number(maxHistory) || 10));
  if (limit === 0 || !remoteJid) return [];

  const rows = db
    .prepare(
      `SELECT sender_type, message_text
       FROM messages
       WHERE session_id = ? AND remote_jid = ?
       ORDER BY id DESC
       LIMIT ?`
    )
    .all(sessionId, remoteJid, limit);

  return rows.reverse().map((row) => ({
    role: row.sender_type === 'customer' ? 'user' : 'assistant',
    content: row.message_text,
  }));
}

function getProviderConfigsMap() {
  const rows = db.prepare('SELECT * FROM ai_providers').all();
  const map = new Map();
  for (const row of rows) {
    map.set(row.provider_id, row);
  }
  return map;
}

function getFallbackOrder() {
  const setting = db.prepare("SELECT value FROM settings WHERE key = 'fallback_order'").get();
  if (setting) {
    try {
      const parsed = JSON.parse(setting.value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // ignore parse error
    }
  }
  return ['gemini', 'groq', 'openrouter', 'mistral', 'pollinations', 'custom'];
}

async function fetchWithTimeout(url, options, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini({
  apiKey,
  baseUrl,
  model,
  systemPrompt,
  messages,
  temperature,
  imageAttachment = null,
}) {
  if (!apiKey) throw new Error('API Key Google Gemini belum diisi');
  const rootUrl = (baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');
  const modelId = model || 'gemini-3.5-flash-lite';
  const url = `${rootUrl}/models/${encodeURIComponent(modelId)}:generateContent`;

  const lastUserIdx = messages.reduce(
    (acc, m, idx) => (m.role === 'user' ? idx : acc),
    -1
  );

  const contents = messages.map((m, idx) => {
    const parts = [{ text: m.content }];
    if (imageAttachment?.base64 && idx === lastUserIdx) {
      parts.push({
        inlineData: {
          mimeType: imageAttachment.mimeType || 'image/jpeg',
          data: imageAttachment.base64,
        },
      });
    }
    return {
      role: m.role === 'assistant' ? 'model' : 'user',
      parts,
    };
  });

  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
      generationConfig: {
        temperature: Number.isFinite(temperature) ? temperature : 0.4,
        maxOutputTokens: 900,
      },
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${body.slice(0, 240)}`);
  }

  const data = await res.json();
  const text =
    data?.candidates?.[0]?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text || '')
      .join('')
      .trim() || '';

  if (!text) throw new Error('Gemini mengembalikan respons kosong');
  return text;
}

async function callOpenAICompatible({
  providerId,
  apiKey,
  baseUrl,
  model,
  systemPrompt,
  messages,
  temperature,
  imageAttachment = null,
}) {
  const meta = getProviderMeta(providerId);
  const requiresKey = meta ? meta.requiresApiKey : false;
  if (requiresKey && !apiKey) {
    throw new Error(`API Key ${providerId} belum diisi`);
  }

  let endpoint = (baseUrl || meta?.defaultBaseUrl || '').replace(/\/+$/, '');
  if (!endpoint) throw new Error(`Base URL ${providerId} tidak valid`);

  if (providerId === 'pollinations') {
    if (!endpoint.endsWith('/openai') && !endpoint.endsWith('/chat/completions')) {
      endpoint = `${endpoint}/openai`;
    }
  } else if (!endpoint.endsWith('/chat/completions')) {
    endpoint = `${endpoint}/chat/completions`;
  }

  const headers = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  if (providerId === 'openrouter') {
    headers['HTTP-Referer'] = 'https://lintasjb.local';
    headers['X-Title'] = 'LintasJB Group Multi-WA AI CS';
  }

  const lastUserIdx = messages.reduce(
    (acc, m, idx) => (m.role === 'user' ? idx : acc),
    -1
  );

  const formattedMessages = messages.map((m, idx) => {
    if (imageAttachment?.base64 && idx === lastUserIdx) {
      return {
        role: m.role,
        content: [
          { type: 'text', text: m.content },
          {
            type: 'image_url',
            image_url: {
              url: `data:${imageAttachment.mimeType || 'image/jpeg'};base64,${imageAttachment.base64}`,
            },
          },
        ],
      };
    }
    return m;
  });

  const payloadMessages = [{ role: 'system', content: systemPrompt }, ...formattedMessages];

  const res = await fetchWithTimeout(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: model || meta?.defaultModel || 'openai',
      messages: payloadMessages,
      temperature: Number.isFinite(temperature) ? temperature : 0.4,
      max_tokens: 900,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${providerId} HTTP ${res.status}: ${body.slice(0, 240)}`);
  }

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error(`${providerId} mengembalikan respons kosong`);
  }
  return content;
}

async function invokeProvider({
  providerId,
  apiKey,
  baseUrl,
  model,
  systemPrompt,
  messages,
  temperature,
  imageAttachment = null,
}) {
  if (providerId === 'gemini') {
    return await callGemini({
      apiKey,
      baseUrl,
      model,
      systemPrompt,
      messages,
      temperature,
      imageAttachment,
    });
  }
  return await callOpenAICompatible({
    providerId,
    apiKey,
    baseUrl,
    model,
    systemPrompt,
    messages,
    temperature,
    imageAttachment,
  });
}

function buildAttemptChain(session, providerConfigs) {
  const candidates = [];
  const seen = new Set();

  const pushCandidate = (providerId, preferredModel = null) => {
    if (!providerId || seen.has(providerId)) return;
    const cfg = providerConfigs.get(providerId);
    const meta = getProviderMeta(providerId);
    if (!cfg || !meta) return;
    if (!cfg.enabled && providerId !== session.ai_provider) return;
    if (meta.requiresApiKey && !cfg.api_key) return;

    seen.add(providerId);
    candidates.push({
      providerId,
      apiKey: cfg.api_key,
      baseUrl: cfg.base_url || meta.defaultBaseUrl,
      model: preferredModel || cfg.default_model || meta.defaultModel,
    });
  };

  pushCandidate(session.ai_provider, session.ai_model);
  pushCandidate(session.fallback_provider, null);

  for (const pid of getFallbackOrder()) {
    pushCandidate(pid, null);
  }

  // Last resort: pollinations even if disabled unless explicitly rejected when nothing else works
  if (!seen.has('pollinations')) {
    const pol = providerConfigs.get('pollinations');
    if (pol?.enabled) {
      pushCandidate('pollinations', pol.default_model);
    }
  }

  return candidates;
}

export async function generateReply({
  session,
  remoteJid = null,
  userMessage,
  contactName = '',
  historyOverride = null,
  imageAttachment = null,
}) {
  const startMs = Date.now();
  const { exactMatch, guides } = findMatchingCorrections(session.id, userMessage);

  if (exactMatch && !imageAttachment) {
    try {
      db.prepare('UPDATE corrections SET hit_count = hit_count + 1 WHERE id = ?').run(
        exactMatch.id
      );
    } catch {
      // non-fatal
    }

    return {
      reply: exactMatch.correct_answer,
      providerUsed: 'correction-exact',
      modelUsed: 'rule-exact',
      matchedCorrectionIds: [exactMatch.id],
      matchedKnowledgeIds: [],
      mode: 'exact',
      latencyMs: Date.now() - startMs,
    };
  }

  const timeCtx = getIndonesianTimeContext();
  const cleanName = sanitizeCustomerName(contactName);
  const shortAck = isShortAcknowledgement(userMessage);
  const knowledgeItems = findRelevantKnowledge(session.id, userMessage);

  let history = Array.isArray(historyOverride)
    ? historyOverride
    : getChatHistory(session.id, remoteJid, session.max_history);

  // Ensure the current userMessage is at the end if not already included in DB history
  const lastMsg = history[history.length - 1];
  if (!lastMsg || lastMsg.role !== 'user' || lastMsg.content !== userMessage) {
    history = [...history, { role: 'user', content: userMessage }];
  }

  const priorHistoryCount = Math.max(0, history.length - 1);
  const shouldGreet = shouldOpenWithGreeting(userMessage, priorHistoryCount, shortAck);
  const hasImage = Boolean(imageAttachment?.base64);
  const isCurrentMessageMedia =
    hasImage ||
    /^\[(Foto dikirim|Pelanggan mengirim foto|Video dikirim|Pelanggan mengirim video|Dokumen:|Pelanggan mengirim dokumen|Pelanggan mengirim lokasi|Pelanggan mengirim pesan suara)/.test(
      String(userMessage || '')
    );

  const systemPromptWithVision = buildSystemPrompt(
    session,
    guides,
    knowledgeItems,
    cleanName,
    timeCtx,
    shouldGreet,
    { hasImageAttachment: hasImage, isCurrentMessageMedia, shortAck }
  );
  const systemPromptTextOnly = hasImage
    ? buildSystemPrompt(
        session,
        guides,
        knowledgeItems,
        cleanName,
        timeCtx,
        shouldGreet,
        { hasImageAttachment: false, isCurrentMessageMedia, shortAck }
      )
    : systemPromptWithVision;

  const providerConfigs = getProviderConfigsMap();
  const chain = buildAttemptChain(session, providerConfigs);
  const errors = [];

  for (const candidate of chain) {
    try {
      const canSendImageToProvider = hasImage && candidate.providerId !== 'pollinations';
      let reply;
      try {
        reply = await invokeProvider({
          providerId: candidate.providerId,
          apiKey: candidate.apiKey,
          baseUrl: candidate.baseUrl,
          model: candidate.model,
          systemPrompt: canSendImageToProvider ? systemPromptWithVision : systemPromptTextOnly,
          messages: history,
          temperature: Number(session.temperature ?? 0.4),
          imageAttachment: canSendImageToProvider ? imageAttachment : null,
        });
      } catch (visionErr) {
        if (!canSendImageToProvider) throw visionErr;
        logger.warn(
          'AI',
          `Vision tidak didukung/gagal di ${candidate.providerId} (${visionErr.message}), mencoba ulang mode teks...`
        );
        reply = await invokeProvider({
          providerId: candidate.providerId,
          apiKey: candidate.apiKey,
          baseUrl: candidate.baseUrl,
          model: candidate.model,
          systemPrompt: systemPromptTextOnly,
          messages: history,
          temperature: Number(session.temperature ?? 0.4),
          imageAttachment: null,
        });
      }

      if (guides.length > 0) {
        const updateHit = db.prepare('UPDATE corrections SET hit_count = hit_count + 1 WHERE id = ?');
        for (const g of guides) {
          updateHit.run(g.id);
        }
      }

      return {
        reply: cleanReplyBrandText(reply),
        providerUsed: candidate.providerId,
        modelUsed: candidate.model,
        matchedCorrectionIds: guides.map((g) => g.id),
        matchedKnowledgeIds: knowledgeItems.map((k) => k.id),
        mode: 'ai',
        latencyMs: Date.now() - startMs,
      };
    } catch (err) {
      errors.push(`${candidate.providerId}: ${err.message}`);
      logger.warn('AI', `Provider ${candidate.providerId} gagal untuk sesi ${session.id}: ${err.message}`);
    }
  }

  logger.error('AI', `Semua provider gagal untuk sesi ${session.id}`, { errors });

  const botName = session.bot_name || 'CS Bot';
  const botTitle = cleanReplyBrandText(
    session.bot_title || 'Customer Service WiFi LintasJB'
  );
  const sapaanKak = cleanName ? `Kak ${cleanName}` : 'Kak';
  let fallbackReply;

  if (shortAck && priorHistoryCount > 0) {
    fallbackReply = `Siap ${sapaanKak}, sama-sama! Mohon ditunggu sebentar ya, nanti begitu ada kabar dari tim kami langsung saya kabari 🙏`;
  } else if (isCurrentMessageMedia) {
    fallbackReply = `Baik ${sapaanKak}, fotonya sudah saya terima dan langsung saya teruskan ke tim teknisi LintasJB untuk dicek ya. Mohon ditunggu sebentar 🙏`;
  } else {
    fallbackReply =
      `${timeCtx.greeting} ${sapaanKak}, saya *${botName}* (${botTitle}). ` +
      `Pesan Kakak sudah saya terima dan sedang saya teruskan ke tim teknis agar bisa segera dibantu. Mohon ditunggu sebentar ya 🙏`;
  }

  return {
    reply: cleanReplyBrandText(fallbackReply),
    providerUsed: 'fallback-template',
    modelUsed: 'static-safe',
    matchedCorrectionIds: guides.map((g) => g.id),
    matchedKnowledgeIds: knowledgeItems.map((k) => k.id),
    mode: 'fallback',
    errors,
    latencyMs: Date.now() - startMs,
  };
}

export async function testProviderConnection(providerId, override = {}) {
  const meta = getProviderMeta(providerId);
  if (!meta) {
    throw new Error(`Provider "${providerId}" tidak dikenal`);
  }

  const stored = db
    .prepare('SELECT * FROM ai_providers WHERE provider_id = ?')
    .get(providerId);

  const apiKey =
    override.api_key && !isMaskedApiKey(override.api_key)
      ? override.api_key.trim()
      : stored?.api_key || '';
  const baseUrl = (override.base_url || stored?.base_url || meta.defaultBaseUrl).trim();
  const model = (override.default_model || stored?.default_model || meta.defaultModel).trim();

  const startMs = Date.now();
  const reply = await invokeProvider({
    providerId,
    apiKey,
    baseUrl,
    model,
    systemPrompt: 'Kamu adalah asisten CS WiFi LintasJB Group. Balas singkat saja.',
    messages: [{ role: 'user', content: 'Tes koneksi. Jawab singkat: Koneksi AI LintasJB Group aktif!' }],
    temperature: 0.2,
  });

  return {
    ok: true,
    providerId,
    model,
    reply,
    latencyMs: Date.now() - startMs,
  };
}

export function listProvidersForClient() {
  const rows = db.prepare('SELECT * FROM ai_providers').all();
  const byId = new Map(rows.map((r) => [r.provider_id, r]));

  return PROVIDER_CATALOG.map((meta) => {
    const row = byId.get(meta.id);
    const hasKey = Boolean(row?.api_key);
    return {
      ...meta,
      enabled: Boolean(row?.enabled),
      hasApiKey: hasKey,
      apiKeyMasked: hasKey ? maskApiKey(row.api_key) : '',
      baseUrl: row?.base_url || meta.defaultBaseUrl,
      defaultModel: row?.default_model || meta.defaultModel,
      updatedAt: row?.updated_at || null,
    };
  });
}
