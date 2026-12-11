import { useEffect, useState } from 'react';
import { Download, Lock, RefreshCw, Server, Terminal } from 'lucide-react';
import { apiRequest, formatUptime } from '../lib/api.js';

export default function SettingsPage({ overview, socket, onPasswordChanged }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdMsg, setPwdMsg] = useState({ type: '', text: '' });
  const [logs, setLogs] = useState([]);

  const loadLogs = async () => {
    const data = await apiRequest('/api/system/logs?limit=120');
    setLogs(data.logs || []);
  };

  useEffect(() => {
    loadLogs().catch(() => {});
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onLog = (entry) => {
      setLogs((prev) => [entry, ...prev].slice(0, 150));
    };
    socket.on('system:log', onLog);
    return () => socket.off('system:log', onLog);
  }, [socket]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ type: '', text: '' });
    setSavingPwd(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setPwdMsg({ type: 'ok', text: 'Password admin berhasil diperbarui.' });
      onPasswordChanged?.();
    } catch (err) {
      setPwdMsg({ type: 'err', text: err.message });
    } finally {
      setSavingPwd(false);
    }
  };

  const handleExportKnowledge = async () => {
    const data = await apiRequest('/api/system/export-knowledge');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lintasjb-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Change Password */}
        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Keamanan &amp; Password Admin</h3>
          </div>

          {pwdMsg.text && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                pwdMsg.type === 'ok'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              }`}
            >
              {pwdMsg.text}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Password Lama
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Password Baru (minimal 8 karakter)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingPwd}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50"
          >
            {savingPwd ? 'Memperbarui...' : 'Simpan Password Baru'}
          </button>
        </form>

        {/* System Health & Backup */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Status Docker 24/7 &amp; Backup Data</h3>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <span className="text-slate-400">Uptime Server</span>
              <p className="mt-1 font-mono text-sm font-bold text-white">
                {formatUptime(overview?.uptimeSeconds ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <span className="text-slate-400">Memori RSS / Heap</span>
              <p className="mt-1 font-mono text-sm font-bold text-white">
                {overview?.memoryRssMb ?? 0} MB / {overview?.heapUsedMb ?? 0} MB
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <span className="text-slate-400">Runtime Node.js</span>
              <p className="mt-1 font-mono text-sm font-bold text-cyan-300">
                {overview?.nodeVersion || '-'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <span className="text-slate-400">Total Pesan Tersimpan</span>
              <p className="mt-1 font-mono text-sm font-bold text-white">
                {overview?.totalMessages ?? 0}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div>
              <p className="text-xs font-bold text-white">Export Backup Koreksi &amp; KB WiFi</p>
              <p className="text-[11px] text-slate-400">
                Unduh seluruh aturan koreksi dan pengetahuan CS WiFi dalam format JSON.
              </p>
            </div>
            <button
              onClick={handleExportKnowledge}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/25"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>

          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-3 text-[11px] text-slate-300">
            <strong className="text-cyan-300">SOP Update Local-First:</strong> Setiap ada pembaruan aplikasi, perubahan selalu diuji &amp; dijalankan di <strong>local</strong> terlebih dahulu agar bisa dicek sebelum di-push ke GitHub atau di-deploy ulang ke Docker VPS.
          </div>
        </div>
      </div>

      {/* Live System Logs */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Log Sistem Real-Time</h3>
          </div>
          <button
            onClick={loadLogs}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800"
          >
            <RefreshCw className="h-3 w-3" /> Segarkan
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] space-y-1">
          {logs.map((l) => (
            <div key={l.id} className="flex gap-2">
              <span className="shrink-0 text-slate-500">
                {new Date(l.timestamp).toLocaleTimeString('id-ID')}
              </span>
              <span
                className={`shrink-0 font-bold ${
                  l.level === 'ERROR'
                    ? 'text-rose-400'
                    : l.level === 'WARN'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                [{l.level}]
              </span>
              <span className="shrink-0 text-cyan-400">[{l.scope}]</span>
              <span className="text-slate-200 break-all">{l.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
