import { useEffect, useState } from 'react';
import { CheckCheck, X } from 'lucide-react';

export default function CorrectionModal({
  open,
  initialData = null,
  sessions = [],
  onClose,
  onSave,
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    id: null,
    session_id: '',
    customer_question: '',
    wrong_answer: '',
    correct_answer: '',
    keywords: '',
    match_mode: 'guide',
    active: true,
    send_revision_now: false,
    target_session_id: '',
    target_jid: '',
  });

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({
      id: initialData?.id || null,
      session_id: initialData?.session_id || '',
      customer_question: initialData?.customer_question || '',
      wrong_answer: initialData?.wrong_answer || '',
      correct_answer: initialData?.correct_answer || '',
      keywords: initialData?.keywords || '',
      match_mode: initialData?.match_mode || 'guide',
      active: initialData?.active !== undefined ? Boolean(initialData.active) : true,
      send_revision_now: false,
      target_session_id: initialData?.target_session_id || '',
      target_jid: initialData?.target_jid || '',
    });
  }, [open, initialData]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave({
        ...form,
        session_id: form.session_id || null,
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan koreksi');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-white">
              {form.id ? 'Edit Koreksi Jawaban Bot' : 'Koreksi & Sesuaikan Jawaban Bot AI'}
            </h3>
            <p className="text-xs text-slate-400">
              Latih bot langsung agar ke depannya tidak mengulangi jawaban yang keliru.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Berlaku Untuk Sesi WhatsApp
              </label>
              <select
                value={form.session_id}
                onChange={(e) => setForm({ ...form, session_id: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="">Semua Sesi (Global LintasJB Group)</option>
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.display_name} (Bot: {s.bot_name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Mode Penerapan Koreksi
              </label>
              <select
                value={form.match_mode}
                onChange={(e) => setForm({ ...form, match_mode: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-cyan-500 focus:outline-none"
              >
                <option value="guide">Panduan AI (Bot menyusun kalimat luwes)</option>
                <option value="exact">Balas Persis (Kirim teks koreksi apa adanya)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Pertanyaan / Topik Pelanggan
            </label>
            <textarea
              rows={2}
              required
              placeholder="Contoh: Berapa harga paket WiFi paling murah di LintasJB Group?"
              value={form.customer_question}
              onChange={(e) => setForm({ ...form, customer_question: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-rose-300">
              Jawaban Bot yang Salah (Opsional — untuk catatan hindari)
            </label>
            <textarea
              rows={2}
              placeholder="Jawaban keliru yang pernah dikeluarkan bot..."
              value={form.wrong_answer}
              onChange={(e) => setForm({ ...form, wrong_answer: e.target.value })}
              className="w-full rounded-xl border border-rose-500/30 bg-slate-950 p-3 text-xs text-slate-300 focus:border-rose-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-emerald-300">
              Jawaban yang Benar (Wajib Diikuti Bot)
            </label>
            <textarea
              rows={4}
              required
              placeholder="Tuliskan jawaban resmi yang benar..."
              value={form.correct_answer}
              onChange={(e) => setForm({ ...form, correct_answer: e.target.value })}
              className="w-full rounded-xl border border-emerald-500/40 bg-slate-950 p-3 text-sm text-white focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Kata Kunci Pemicu (pisahkan dengan koma)
            </label>
            <input
              type="text"
              placeholder="harga, paket, murah, biaya, pasang"
              value={form.keywords}
              onChange={(e) => setForm({ ...form, keywords: e.target.value })}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {!form.id && form.target_jid && (
            <label className="flex items-start gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={form.send_revision_now}
                onChange={(e) => setForm({ ...form, send_revision_now: e.target.checked })}
                className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-cyan-500"
              />
              <div>
                <span className="block text-xs font-bold text-cyan-200">
                  Sekaligus kirim ralat jawaban ini ke WhatsApp pelanggan sekarang
                </span>
                <span className="text-[11px] text-cyan-300/80">
                  Pelanggan akan langsung menerima pesan ralat berisi jawaban yang benar.
                </span>
              </div>
            </label>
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-5 py-2 text-xs font-bold text-slate-950 hover:opacity-95 disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Koreksi AI'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
