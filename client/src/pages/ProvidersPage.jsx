import { useState } from 'react';
import { CheckCircle2, ExternalLink, KeyRound, Save, Zap } from 'lucide-react';
import { apiRequest } from '../lib/api.js';

export default function ProvidersPage({ providers, onRefresh }) {
  const [drafts, setDrafts] = useState({});
  const [testingId, setTestingId] = useState('');
  const [savingId, setSavingId] = useState('');
  const [testResults, setTestResults] = useState({});
  const [notice, setNotice] = useState('');

  const getDraft = (p) =>
    drafts[p.id] || {
      enabled: p.enabled,
      api_key: p.apiKeyMasked || '',
      base_url: p.baseUrl || p.defaultBaseUrl,
      default_model: p.defaultModel,
    };

  const updateDraft = (id, patch, baseProvider) => {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        ...getDraft(baseProvider),
        ...patch,
      },
    }));
  };

  const handleSave = async (p) => {
    const d = getDraft(p);
    setSavingId(p.id);
    setNotice('');
    try {
      await apiRequest(`/api/providers/${p.id}`, {
        method: 'PUT',
        body: d,
      });
      await onRefresh();
      setNotice(`Konfigurasi ${p.name} berhasil disimpan.`);
    } catch (err) {
      setNotice(`Gagal menyimpan ${p.name}: ${err.message}`);
    } finally {
      setSavingId('');
    }
  };

  const handleTest = async (p) => {
    const d = getDraft(p);
    setTestingId(p.id);
    try {
      const res = await apiRequest(`/api/providers/${p.id}/test`, {
        method: 'POST',
        body: d,
      });
      setTestResults((prev) => ({ ...prev, [p.id]: res }));
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [p.id]: { ok: false, error: err.message },
      }));
    } finally {
      setTestingId('');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-white">Pilihan Bot AI Gratis &amp; Cadangan Otomatis</h2>
        <p className="text-xs text-slate-400">
          Aktifkan satu atau lebih provider AI gratis di bawah ini. Jika salah satu limit kuota tercapai, sistem otomatis beralih ke provider cadangan agar CS tetap berjalan 24 jam.
        </p>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="font-bold">
            &times;
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {providers.map((p) => {
          const d = getDraft(p);
          const testRes = testResults[p.id];
          return (
            <div
              key={p.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/85 p-5 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-white">{p.name}</h3>
                      <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-bold text-cyan-300">
                        {p.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                      {p.freeTierInfo}
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={Boolean(d.enabled)}
                      onChange={(e) => updateDraft(p.id, { enabled: e.target.checked }, p)}
                      className="h-4 w-4 rounded border-slate-600 bg-slate-950 text-emerald-500"
                    />
                    <span className={d.enabled ? 'text-emerald-300' : 'text-slate-500'}>
                      {d.enabled ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </label>
                </div>

                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5">
                  {p.requiresApiKey && (
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                          <KeyRound className="h-3 w-3 text-cyan-400" />
                          API Key Gratis
                        </label>
                        {p.docsUrl && (
                          <a
                            href={p.docsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:underline"
                          >
                            Ambil Key Gratis <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      <input
                        type="password"
                        placeholder={
                          p.hasApiKey ? 'Tersimpan (isi baru untuk mengganti)' : 'Tempel API Key di sini...'
                        }
                        value={d.api_key}
                        onChange={(e) => updateDraft(p.id, { api_key: e.target.value }, p)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-mono text-white focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                        Model Default
                      </label>
                      <select
                        value={d.default_model}
                        onChange={(e) => updateDraft(p.id, { default_model: e.target.value }, p)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                      >
                        {p.models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                        Endpoint URL
                      </label>
                      <input
                        type="text"
                        value={d.base_url}
                        onChange={(e) => updateDraft(p.id, { base_url: e.target.value }, p)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-[11px] font-mono text-slate-300 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {testRes && (
                  <div
                    className={`rounded-xl border p-3 text-xs ${
                      testRes.ok
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
                    }`}
                  >
                    {testRes.ok ? (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                        <div>
                          <p className="font-bold">
                            Terhubung ({testRes.latencyMs}ms) — Model: {testRes.model}
                          </p>
                          <p className="mt-0.5 text-[11px] text-emerald-100/90">
                            Balasan: &quot;{testRes.reply}&quot;
                          </p>
                        </div>
                      </div>
                    ) : (
                      <p>Gagal tes koneksi: {testRes.error}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-800/80 pt-3">
                <button
                  type="button"
                  onClick={() => handleTest(p)}
                  disabled={testingId === p.id}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 disabled:opacity-50"
                >
                  <Zap className="h-3.5 w-3.5 text-amber-400" />
                  {testingId === p.id ? 'Menguji...' : 'Tes Koneksi'}
                </button>
                <button
                  type="button"
                  onClick={() => handleSave(p)}
                  disabled={savingId === p.id}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {savingId === p.id ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
