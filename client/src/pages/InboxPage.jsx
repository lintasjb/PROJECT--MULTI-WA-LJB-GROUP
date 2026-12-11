import { useEffect, useState } from 'react';
import {
  Bot,
  PauseCircle,
  PlayCircle,
  Search,
  Send,
  UserCheck,
  Wrench,
} from 'lucide-react';
import CorrectionModal from '../components/CorrectionModal.jsx';
import { apiRequest, formatDateTime, formatPhone } from '../lib/api.js';

export default function InboxPage({ sessions, socket }) {
  const [chats, setChats] = useState([]);
  const [filterSession, setFilterSession] = useState('');
  const [search, setSearch] = useState('');
  const [selectedChat, setSelectedChat] = useState(null);
  const [chatDetail, setChatDetail] = useState({ messages: [], chatState: null, session: null });
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [correctionData, setCorrectionData] = useState(null);
  const [notice, setNotice] = useState('');

  const loadChats = async () => {
    const params = new URLSearchParams();
    if (filterSession) params.set('session_id', filterSession);
    if (search) params.set('search', search);
    const data = await apiRequest(`/api/chats?${params.toString()}`);
    setChats(data.chats || []);
  };

  const loadMessages = async (sessionId, remoteJid) => {
    const data = await apiRequest(
      `/api/chats/${sessionId}/${encodeURIComponent(remoteJid)}/messages`
    );
    setChatDetail(data);
  };

  useEffect(() => {
    loadChats().catch(() => {});
  }, [filterSession, search]);

  useEffect(() => {
    if (!selectedChat) return;
    loadMessages(selectedChat.session_id, selectedChat.remote_jid).catch(() => {});
  }, [selectedChat]);

  useEffect(() => {
    if (!socket) return;
    const onNewMsg = (payload) => {
      loadChats().catch(() => {});
      if (
        selectedChat &&
        payload.sessionId === selectedChat.session_id &&
        payload.remoteJid === selectedChat.remote_jid
      ) {
        loadMessages(selectedChat.session_id, selectedChat.remote_jid).catch(() => {});
      }
    };
    socket.on('message:new', onNewMsg);
    return () => socket.off('message:new', onNewMsg);
  }, [socket, selectedChat]);

  const handleSendManual = async (e) => {
    e.preventDefault();
    if (!selectedChat || !replyText.trim()) return;
    setSending(true);
    try {
      await apiRequest(
        `/api/chats/${selectedChat.session_id}/${encodeURIComponent(selectedChat.remote_jid)}/reply`,
        {
          method: 'POST',
          body: { text: replyText.trim(), pauseBot: true },
        }
      );
      setReplyText('');
      await loadMessages(selectedChat.session_id, selectedChat.remote_jid);
    } catch (err) {
      setNotice(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleToggleChatBot = async (paused) => {
    if (!selectedChat) return;
    await apiRequest(
      `/api/chats/${selectedChat.session_id}/${encodeURIComponent(
        selectedChat.remote_jid
      )}/bot-toggle`,
      {
        method: 'POST',
        body: { paused, minutes: 60 },
      }
    );
    await loadMessages(selectedChat.session_id, selectedChat.remote_jid);
    await loadChats();
  };

  const handleSaveCorrection = async (form) => {
    const res = await apiRequest('/api/corrections', {
      method: 'POST',
      body: form,
    });
    setNotice(
      res.revisionSent
        ? 'Koreksi disimpan & pesan ralat sudah dikirim ke WhatsApp pelanggan!'
        : 'Koreksi jawaban bot berhasil disimpan!'
    );
    if (selectedChat) {
      await loadMessages(selectedChat.session_id, selectedChat.remote_jid);
    }
  };

  const isBotPausedForChat =
    chatDetail.chatState?.bot_paused_until &&
    new Date(chatDetail.chatState.bot_paused_until).getTime() > Date.now();

  return (
    <div className="flex h-[calc(100vh-8.5rem)] flex-col gap-3">
      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="font-bold">
            &times;
          </button>
        </div>
      )}

      <div className="grid flex-1 min-h-0 grid-cols-1 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/80 lg:grid-cols-12">
        {/* Left Chat List */}
        <div className="flex flex-col border-b border-slate-800 lg:col-span-4 lg:border-b-0 lg:border-r min-h-0">
          <div className="space-y-2 border-b border-slate-800 p-3">
            <select
              value={filterSession}
              onChange={(e) => setFilterSession(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="">Semua Sesi WhatsApp</option>
              {sessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.display_name} ({s.bot_name})
                </option>
              ))}
            </select>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                placeholder="Cari nama atau nomor pelanggan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pl-8 pr-3 text-xs text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/60">
            {chats.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-300">
                Belum ada percakapan masuk. Pesan pelanggan WhatsApp akan tampil real-time di sini.
              </div>
            ) : (
              chats.map((c) => {
                const active =
                  selectedChat?.session_id === c.session_id &&
                  selectedChat?.remote_jid === c.remote_jid;
                return (
                  <button
                    key={`${c.session_id}:${c.remote_jid}`}
                    onClick={() => setSelectedChat(c)}
                    className={`w-full p-3.5 text-left transition-colors ${
                      active ? 'bg-cyan-500/10 border-l-2 border-l-cyan-400' : 'hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate">
                        {c.contact_name || formatPhone(c.remote_jid)}
                      </span>
                      <span className="text-xs text-slate-300 shrink-0">
                        {formatDateTime(c.last_message_at)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="text-xs text-cyan-300 font-medium truncate">
                        {c.session_display_name} • Bot: {c.bot_name}
                      </span>
                      {c.unread_count > 0 && (
                        <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-xs font-bold text-slate-950">
                          {c.unread_count}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-slate-300 truncate">
                      {c.last_message_text || '-'}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Conversation Thread */}
        <div className="flex flex-col lg:col-span-8 min-h-0">
          {!selectedChat ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-slate-500">
              <Bot className="h-12 w-12 text-slate-700 mb-3" />
              <p className="text-sm font-semibold text-slate-300">
                Pilih percakapan di sebelah kiri
              </p>
              <p className="mt-1 max-w-sm text-xs">
                Anda bisa memantau balasan Bot AI, membalas manual sebagai admin, atau mengklik tombol{' '}
                <strong className="text-cyan-300">Koreksi Jawaban</strong> jika bot menjawab keliru.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/60 px-4 py-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {selectedChat.contact_name || formatPhone(selectedChat.remote_jid)}
                  </h3>
                  <p className="text-xs font-mono text-slate-300">
                    {formatPhone(selectedChat.remote_jid)} • Sesi: {chatDetail.session?.display_name} (Bot:{' '}
                    {chatDetail.session?.bot_name})
                  </p>
                </div>

                {isBotPausedForChat ? (
                  <button
                    onClick={() => handleToggleChatBot(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300"
                  >
                    <PlayCircle className="h-3.5 w-3.5" />
                    Aktifkan Bot Kembali
                  </button>
                ) : (
                  <button
                    onClick={() => handleToggleChatBot(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Ambil Alih (Jeda Bot 1 Jam)
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 p-4">
                {chatDetail.messages.map((m) => {
                  const isCustomer = m.sender_type === 'customer';
                  const isBot = m.sender_type === 'bot';
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow ${
                          isCustomer
                            ? 'bg-slate-800 text-slate-100 rounded-tl-sm'
                            : isBot
                            ? 'bg-cyan-950/70 border border-cyan-500/30 text-slate-100 rounded-tr-sm'
                            : 'bg-emerald-950/70 border border-emerald-500/30 text-slate-100 rounded-tr-sm'
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                          {isCustomer ? (
                            <span className="text-slate-300">Pelanggan</span>
                          ) : isBot ? (
                            <span className="flex items-center gap-1 text-cyan-300">
                              <Bot className="h-3.5 w-3.5" />
                              {chatDetail.session?.bot_name || 'Bot AI'} ({m.ai_provider_used || 'AI'})
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-emerald-300">
                              <UserCheck className="h-3.5 w-3.5" />
                              Admin LintasJB
                            </span>
                          )}
                          <span className="text-slate-300 font-normal normal-case">
                            {formatDateTime(m.created_at)}
                          </span>
                        </div>

                        {m.media_path && m.media_type?.startsWith('image/') && (
                          <a
                            href={`/api/chats/media/${m.media_path}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mb-2 block overflow-hidden rounded-xl border border-slate-700/80 bg-slate-950"
                          >
                            <img
                              src={`/api/chats/media/${m.media_path}`}
                              alt="Foto dari pelanggan"
                              className="max-h-64 w-auto object-contain"
                              loading="lazy"
                            />
                          </a>
                        )}

                        <p className="whitespace-pre-wrap text-sm leading-relaxed">
                          {m.message_text}
                        </p>

                        {isBot && (
                          <div className="mt-2 flex justify-end border-t border-cyan-500/20 pt-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setCorrectionData({
                                  session_id: selectedChat.session_id,
                                  customer_question:
                                    m.trigger_question_text || 'Pertanyaan pelanggan WiFi',
                                  wrong_answer: m.message_text,
                                  correct_answer: '',
                                  keywords: '',
                                  match_mode: 'guide',
                                  target_session_id: selectedChat.session_id,
                                  target_jid: selectedChat.remote_jid,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-300 hover:bg-amber-500/25 border border-amber-500/30"
                            >
                              <Wrench className="h-3.5 w-3.5" />
                              Koreksi Jawaban Ini
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSendManual}
                className="flex items-center gap-2 border-t border-slate-800 bg-slate-950/80 p-3"
              >
                <input
                  type="text"
                  placeholder="Balas manual sebagai admin (otomatis jeda bot sementara)..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !replyText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  Kirim
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <CorrectionModal
        open={Boolean(correctionData)}
        initialData={correctionData}
        sessions={sessions}
        onClose={() => setCorrectionData(null)}
        onSave={handleSaveCorrection}
      />
    </div>
  );
}
