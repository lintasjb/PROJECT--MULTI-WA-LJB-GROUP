import { useEffect, useState } from 'react';
import {
  BookOpen,
  Bot,
  Edit3,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import CorrectionModal from '../components/CorrectionModal.jsx';
import { apiRequest } from '../lib/api.js';

export default function TrainingPage({ sessions }) {
  const [subTab, setSubTab] = useState('corrections');
  const [corrections, setCorrections] = useState([]);
  const [knowledge, setKnowledge] = useState([]);
  const [corrModalOpen, setCorrModalOpen] = useState(false);
  const [editingCorr, setEditingCorr] = useState(null);

  // Knowledge form state
  const [kbForm, setKbForm] = useState(null);

  // Simulator state
  const [simSessionId, setSimSessionId] = useState('');
  const [simInput, setSimInput] = useState('');
  const [simChat, setSimChat] = useState([]);
  const [simLoading, setSimLoading] = useState(false);

  const [notice, setNotice] = useState('');

  const loadAll = async () => {
    const [corrData, kbData] = await Promise.all([
      apiRequest('/api/corrections'),
      apiRequest('/api/knowledge'),
    ]);
    setCorrections(corrData.corrections || []);
    setKnowledge(kbData.knowledge || []);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  useEffect(() => {
    if (!simSessionId && sessions.length > 0) {
      setSimSessionId(sessions[0].id);
    }
  }, [sessions, simSessionId]);

  const handleSaveCorrection = async (form) => {
    if (form.id) {
      await apiRequest(`/api/corrections/${form.id}`, { method: 'PUT', body: form });
      setNotice('Aturan koreksi diperbarui.');
    } else {
      await apiRequest('/api/corrections', { method: 'POST', body: form });
      setNotice('Aturan koreksi baru ditambahkan.');
    }
    await loadAll();
  };

  const handleToggleCorr = async (c) => {
    await apiRequest(`/api/corrections/${c.id}`, {
      method: 'PUT',
      body: { active: !c.active },
    });
    await loadAll();
  };

  const handleDeleteCorr = async (id) => {
    if (!window.confirm('Hapus aturan koreksi ini?')) return;
    await apiRequest(`/api/corrections/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleSaveKb = async (e) => {
    e.preventDefault();
    if (!kbForm) return;
    if (kbForm.id) {
      await apiRequest(`/api/knowledge/${kbForm.id}`, {
        method: 'PUT',
        body: { ...kbForm, session_id: kbForm.session_id || null },
      });
      setNotice('Basis pengetahuan diperbarui.');
    } else {
      await apiRequest('/api/knowledge', {
        method: 'POST',
        body: { ...kbForm, session_id: kbForm.session_id || null },
      });
      setNotice('Basis pengetahuan baru ditambahkan.');
    }
    setKbForm(null);
    await loadAll();
  };

  const handleDeleteKb = async (id) => {
    if (!window.confirm('Hapus item pengetahuan WiFi ini?')) return;
    await apiRequest(`/api/knowledge/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleRunSimulator = async (e) => {
    e.preventDefault();
    if (!simSessionId || !simInput.trim()) return;
    const question = simInput.trim();
    setSimInput('');
    const nextHistory = simChat.map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));

    setSimChat((prev) => [...prev, { role: 'user', text: question }]);
    setSimLoading(true);
    try {
      const res = await apiRequest('/api/simulator/chat', {
        method: 'POST',
        body: { sessionId: simSessionId, message: question, history: nextHistory },
      });
      setSimChat((prev) => [
        ...prev,
        {
          role: 'bot',
          text: res.reply,
          question,
          meta: res,
        },
      ]);
    } catch (err) {
      setSimChat((prev) => [
        ...prev,
        { role: 'error', text: err.message || 'Gagal simulasi' },
      ]);
    } finally {
      setSimLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">
            Kustomisasi Jawaban Bot &amp; Basis Pengetahuan WiFi
          </h2>
          <p className="text-xs text-slate-400">
            Sesuaikan jika bot salah menjawab, lengkapi info layanan WiFi LintasJB Group, dan uji coba langsung di simulator.
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">
          {[
            { id: 'corrections', label: 'Koreksi Bot', icon: Wrench },
            { id: 'knowledge', label: 'Knowledge Base WiFi', icon: BookOpen },
            { id: 'simulator', label: 'Simulator Uji Bot', icon: Sparkles },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  subTab === t.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="font-bold">
            &times;
          </button>
        </div>
      )}

      {/* TAB 1: CORRECTIONS */}
      {subTab === 'corrections' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setEditingCorr(null);
                setCorrModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950"
            >
              <Plus className="h-4 w-4" />
              Tambah Koreksi Jawaban
            </button>
          </div>

          <div className="space-y-3">
            {corrections.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs text-slate-500">
                Belum ada koreksi jawaban. Jika bot pernah menjawab salah, tambahkan koreksinya di sini atau langsung dari menu Inbox.
              </div>
            ) : (
              corrections.map((c) => (
                <div
                  key={c.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          c.match_mode === 'exact'
                            ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                            : 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        }`}
                      >
                        {c.match_mode === 'exact' ? 'Balas Persis' : 'Panduan AI'}
                      </span>
                      <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-0.5 text-[10px] font-semibold text-slate-300">
                        {c.session_id
                          ? `${c.session_display_name || c.session_id} (${c.bot_name || ''})`
                          : 'Global Semua Sesi'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Dipakai {c.hit_count}x
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleToggleCorr(c)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          c.active
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : 'border-slate-700 bg-slate-950 text-slate-500'
                        }`}
                      >
                        {c.active ? 'Aktif' : 'Nonaktif'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingCorr(c);
                          setCorrModalOpen(true);
                        }}
                        className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-cyan-500/40"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteCorr(c.id)}
                        className="rounded-lg border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded-xl bg-slate-950/70 p-3 border border-slate-800/80">
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Pertanyaan Pelanggan:
                      </p>
                      <p className="mt-1 text-xs text-slate-200">{c.customer_question}</p>
                      {c.wrong_answer && (
                        <p className="mt-2 text-[11px] text-rose-300/80 line-through">
                          Salah: {c.wrong_answer}
                        </p>
                      )}
                    </div>
                    <div className="rounded-xl bg-emerald-950/20 p-3 border border-emerald-500/25">
                      <p className="text-[10px] font-bold uppercase text-emerald-300">
                        Jawaban Benar:
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-xs text-emerald-100">
                        {c.correct_answer}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 2: KNOWLEDGE BASE */}
      {subTab === 'knowledge' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() =>
                setKbForm({
                  id: null,
                  session_id: '',
                  category: 'Paket & Harga',
                  title: '',
                  content: '',
                  keywords: '',
                  priority: 8,
                  active: true,
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950"
            >
              <Plus className="h-4 w-4" />
              Tambah Info WiFi / FAQ
            </button>
          </div>

          {kbForm && (
            <form
              onSubmit={handleSaveKb}
              className="rounded-2xl border border-cyan-500/40 bg-slate-900 p-5 space-y-4"
            >
              <h3 className="text-sm font-bold text-white">
                {kbForm.id ? 'Edit Pengetahuan WiFi' : 'Tambah Basis Pengetahuan WiFi'}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Kategori (misal: Paket WiFi)"
                  value={kbForm.category}
                  onChange={(e) => setKbForm({ ...kbForm, category: e.target.value })}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <select
                  value={kbForm.session_id || ''}
                  onChange={(e) => setKbForm({ ...kbForm, session_id: e.target.value })}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="">Global Semua Sesi</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.display_name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  max="10"
                  placeholder="Prioritas (1-10)"
                  value={kbForm.priority}
                  onChange={(e) =>
                    setKbForm({ ...kbForm, priority: Number.parseInt(e.target.value || '5', 10) })
                  }
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
              </div>

              <input
                type="text"
                required
                placeholder="Judul Informasi (misal: Daftar Paket WiFi Rumahan LintasJB)"
                value={kbForm.title}
                onChange={(e) => setKbForm({ ...kbForm, title: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white"
              />

              <textarea
                rows={4}
                required
                placeholder="Isi informasi lengkap yang akan dibaca bot saat menjawab pelanggan..."
                value={kbForm.content}
                onChange={(e) => setKbForm({ ...kbForm, content: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-xs text-white"
              />

              <input
                type="text"
                placeholder="Kata kunci koma: paket, harga, mbps, bulanan"
                value={kbForm.keywords}
                onChange={(e) => setKbForm({ ...kbForm, keywords: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white"
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setKbForm(null)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950"
                >
                  Simpan Pengetahuan
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {knowledge.map((k) => (
              <div
                key={k.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-4 space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold text-cyan-300 border border-cyan-500/30">
                      {k.category} • P{k.priority}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      {k.session_id ? k.session_display_name || k.session_id : 'Global'}
                    </span>
                  </div>
                  <h4 className="mt-2 text-sm font-bold text-white">{k.title}</h4>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-300">
                    {k.content}
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-800/80 pt-2">
                  <button
                    onClick={() => setKbForm(k)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-cyan-500/40"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                  <button
                    onClick={() => handleDeleteKb(k.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3 w-3" /> Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SIMULATOR */}
      {subTab === 'simulator' && (
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-sm font-bold text-white">
                Simulator Uji Coba Bot AI Customer Service
              </h3>
              <p className="text-xs text-slate-400">
                Uji balasan bot per sesi WhatsApp sebelum pelanggan nyata bertanya. Jika ada yang salah, klik tombol Koreksi langsung!
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={simSessionId}
                onChange={(e) => {
                  setSimSessionId(e.target.value);
                  setSimChat([]);
                }}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name} — Bot: {s.bot_name} ({s.ai_provider})
                  </option>
                ))}
              </select>
              <button
                onClick={() => setSimChat([])}
                className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Reset
              </button>
            </div>
          </div>

          <div className="h-80 overflow-y-auto space-y-3 rounded-xl border border-slate-800 bg-slate-950/80 p-4">
            {simChat.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center text-xs text-slate-500">
                <MessageSquare className="h-8 w-8 text-slate-700 mb-2" />
                Coba ketik pertanyaan pelanggan WiFi, misalnya: &quot;Halo min, lampu modem saya LOS merah kenapa ya?&quot;
              </div>
            ) : (
              simChat.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs ${
                      m.role === 'user'
                        ? 'bg-emerald-600/25 border border-emerald-500/30 text-white'
                        : m.role === 'error'
                        ? 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
                        : 'bg-slate-900 border border-slate-700 text-slate-100'
                    }`}
                  >
                    {m.role === 'bot' && m.meta && (
                      <div className="mb-1 flex flex-wrap items-center gap-2 text-[10px] text-cyan-300 font-bold">
                        <Bot className="h-3 w-3" />
                        <span>{m.meta.session?.bot_name}</span>
                        <span className="text-slate-500">•</span>
                        <span>
                          {m.meta.providerUsed} ({m.meta.latencyMs}ms)
                        </span>
                      </div>
                    )}
                    <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                    {m.role === 'bot' && (
                      <div className="mt-2 flex justify-end border-t border-slate-800 pt-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCorr({
                              session_id: simSessionId,
                              customer_question: m.question,
                              wrong_answer: m.text,
                              correct_answer: '',
                              keywords: '',
                              match_mode: 'guide',
                            });
                            setCorrModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-300 hover:bg-amber-500/25"
                        >
                          <Wrench className="h-3 w-3" />
                          Koreksi Jawaban Ini
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleRunSimulator} className="flex gap-2">
            <input
              type="text"
              placeholder="Ketik pertanyaan simulasi pelanggan WiFi..."
              value={simInput}
              onChange={(e) => setSimInput(e.target.value)}
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={simLoading || !simInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              {simLoading ? 'Mengetik...' : 'Uji Bot'}
            </button>
          </form>
        </div>
      )}

      <CorrectionModal
        open={corrModalOpen}
        initialData={editingCorr}
        sessions={sessions}
        onClose={() => setCorrModalOpen(false)}
        onSave={handleSaveCorrection}
      />
    </div>
  );
}
