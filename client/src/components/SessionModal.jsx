import { useEffect, useState } from 'react';
import { Bot, Cpu, Shield, Sparkles, X } from 'lucide-react';

export default function SessionModal({
  open,
  mode = 'create',
  initialSession = null,
  providers = [],
  defaultPrompt = '',
  onClose,
  onSave,
}) {
  const [tab, setTab] = useState('identity');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    id: '',
    display_name: '',
    bot_name: 'Sinta',
    bot_title: 'Customer Service WiFi LintasJB Group',
    bot_greeting: 'Halo! Saya Sinta, Customer Service WiFi LintasJB Group. Ada yang bisa saya bantu?',
    bot_enabled: true,
    ai_provider: 'pollinations',
    ai_model: 'openai',
    fallback_provider: 'pollinations',
    temperature: 0.4,
    max_history: 10,
    system_prompt: defaultPrompt,
    reply_delay_ms: 1200,
    ignore_groups: true,
    human_takeover_minutes: 30,
    auto_start: true,
  });

  useEffect(() => {
    if (!open) return;
    setTab('identity');
    setError('');
    if (mode === 'edit' && initialSession) {
      setForm({
        id: initialSession.id,
        display_name: initialSession.display_name || '',
        bot_name: initialSession.bot_name || 'Sinta',
        bot_title: initialSession.bot_title || 'Customer Service WiFi LintasJB Group',
        bot_greeting: initialSession.bot_greeting || '',
        bot_enabled: Boolean(initialSession.bot_enabled),
        ai_provider: initialSession.ai_provider || 'pollinations',
        ai_model: initialSession.ai_model || 'openai',
        fallback_provider: initialSession.fallback_provider || 'pollinations',
        temperature: initialSession.temperature ?? 0.4,
        max_history: initialSession.max_history ?? 10,
        system_prompt: initialSession.system_prompt || defaultPrompt,
        reply_delay_ms: initialSession.reply_delay_ms ?? 1200,
        ignore_groups: Boolean(initialSession.ignore_groups),
        human_takeover_minutes: initialSession.human_takeover_minutes ?? 30,
        auto_start: Boolean(initialSession.auto_start),
      });
    } else {
      setForm({
        id: '',
        display_name: '',
        bot_name: 'Nadia',
        bot_title: 'Customer Service WiFi LintasJB Group',
        bot_greeting:
          'Halo Kak! Saya Nadia, Customer Service WiFi LintasJB Group. Ada kendala WiFi atau pertanyaan layanan yang bisa dibantu?',
        bot_enabled: true,
        ai_provider: 'pollinations',
        ai_model: 'openai',
        fallback_provider: 'pollinations',
        temperature: 0.4,
        max_history: 10,
        system_prompt: defaultPrompt,
        reply_delay_ms: 1200,
        ignore_groups: true,
        human_takeover_minutes: 30,
        auto_start: true,
      });
    }
  }, [open, mode, initialSession, defaultPrompt]);

  if (!open) return null;

  const selectedProviderMeta = providers.find((p) => p.id === form.ai_provider);
  const availableModels = selectedProviderMeta?.models || [];

  const handleProviderChange = (providerId) => {
    const meta = providers.find((p) => p.id === providerId);
    setForm((prev) => ({
      ...prev,
      ai_provider: providerId,
      ai_model: meta?.defaultModel || meta?.models?.[0]?.id || '',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(form, mode);
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan sesi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">
              {mode === 'edit'
                ? `Edit Sesi & Bot AI: ${initialSession?.id}`
                : 'Tambah Sesi WhatsApp & Bot AI Baru'}
            </h2>
            <p className="text-xs text-slate-400">
              Atur nama bot AI, gelar Customer Service, provider AI gratis, &amp; keamanan anti-ban.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex gap-1 border-b border-slate-800 bg-slate-950/60 px-6 pt-3">
          {[
            { id: 'identity', label: 'Identitas & Nama Bot', icon: Bot },
            { id: 'ai', label: 'Mesin AI Gratis', icon: Cpu },
            { id: 'prompt', label: 'Prompt CS WiFi', icon: Sparkles },
            { id: 'safety', label: 'Anti-Ban & 24/7', icon: Shield },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 rounded-t-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-slate-900 text-cyan-300 border-t border-x border-slate-800'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-300">
              {error}
            </div>
          )}

          {tab === 'identity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    ID Sesi (slug unik)
                  </label>
                  <input
                    type="text"
                    required
                    disabled={mode === 'edit'}
                    placeholder="misal: cs-area-timur"
                    value={form.id}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        id: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''),
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none disabled:opacity-60 font-mono"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Huruf kecil, angka, tanda `-` atau `_` (2-40 karakter).
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Label / Area Sesi WhatsApp
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="misal: CS WiFi Area Timur"
                    value={form.display_name}
                    onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                    Identitas Bot AI Khusus Sesi Ini
                  </span>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.bot_enabled}
                      onChange={(e) => setForm({ ...form, bot_enabled: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-cyan-500"
                    />
                    Aktifkan Auto-Reply Bot AI
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                      Nama Bot AI (Berbeda tiap sesi)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="misal: Sinta / Nadia / Raka"
                      value={form.bot_name}
                      onChange={(e) => setForm({ ...form, bot_name: e.target.value })}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                      Gelar / Jabatan Bot AI
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Customer Service WiFi LintasJB Group"
                      value={form.bot_title}
                      onChange={(e) => setForm({ ...form, bot_title: e.target.value })}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Kalimat Sapaan Khas Bot
                  </label>
                  <input
                    type="text"
                    value={form.bot_greeting}
                    onChange={(e) => setForm({ ...form, bot_greeting: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Provider Bot AI Utama (Gratis)
                  </label>
                  <select
                    value={form.ai_provider}
                    onChange={(e) => handleProviderChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} {p.enabled ? '✓' : '(Belum Aktif)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Model AI Pilihan
                  </label>
                  <select
                    value={form.ai_model}
                    onChange={(e) => setForm({ ...form, ai_model: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  >
                    {availableModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                  Nama Model Custom (Opsional, ketik manual jika perlu)
                </label>
                <input
                  type="text"
                  value={form.ai_model}
                  onChange={(e) => setForm({ ...form, ai_model: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Provider Cadangan (Fallback)
                  </label>
                  <select
                    value={form.fallback_provider}
                    onChange={(e) => setForm({ ...form, fallback_provider: e.target.value })}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  >
                    {providers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.id}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Kreativitas (Temperature: {form.temperature})
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.1"
                    value={form.temperature}
                    onChange={(e) =>
                      setForm({ ...form, temperature: Number.parseFloat(e.target.value) })
                    }
                    className="mt-2 w-full accent-cyan-400"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Ingatan Chat Terakhir
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={form.max_history}
                    onChange={(e) =>
                      setForm({ ...form, max_history: Number.parseInt(e.target.value || '10', 10) })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'prompt' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-300">
                  Instruksi Persona &amp; SOP Customer Service WiFi
                </label>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, system_prompt: defaultPrompt })}
                  className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                >
                  Muat Template CS WiFi LintasJB
                </button>
              </div>
              <textarea
                rows={11}
                value={form.system_prompt}
                onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3.5 text-xs leading-relaxed text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
              <p className="text-[11px] text-slate-400">
                Basis Pengetahuan dan aturan Koreksi Admin otomatis digabungkan dengan prompt ini setiap kali bot membalas pelanggan.
              </p>
            </div>
          )}

          {tab === 'safety' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Jeda Mengetik Sebelum Balas (ms)
                  </label>
                  <input
                    type="number"
                    min="300"
                    max="8000"
                    step="100"
                    value={form.reply_delay_ms}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        reply_delay_ms: Number.parseInt(e.target.value || '1200', 10),
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Meniru tempo manusia mengetik (rekomendasi: 1000-2000 ms).
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                    Jeda Bot Saat Admin Membalas Manual (menit)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="1440"
                    value={form.human_takeover_minutes}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        human_takeover_minutes: Number.parseInt(e.target.value || '30', 10),
                      })
                    }
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Jika admin membalas dari HP/dashboard, bot otomatis diam sementara agar tidak bentrok.
                  </p>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.ignore_groups}
                    onChange={(e) => setForm({ ...form, ignore_groups: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-cyan-500"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-slate-200">
                      Abaikan Pesan dari Grup WhatsApp
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Direkomendasikan aktif agar bot hanya fokus membalas chat pribadi pelanggan WiFi.
                    </span>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.auto_start}
                    onChange={(e) => setForm({ ...form, auto_start: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-cyan-500"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-slate-200">
                      Auto-Start Saat Server / Docker Menyala (24 Jam)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Sesi otomatis menyambung kembali saat container Docker restart.
                    </span>
                  </div>
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:opacity-95 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : mode === 'edit' ? 'Simpan Perubahan' : 'Buat Sesi WhatsApp'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
