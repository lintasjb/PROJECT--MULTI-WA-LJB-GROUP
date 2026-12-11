import { useState } from 'react';
import {
  Bot,
  Edit3,
  Link2,
  LogOut,
  Plus,
  Power,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import ConnectModal from '../components/ConnectModal.jsx';
import SessionModal from '../components/SessionModal.jsx';
import { apiRequest } from '../lib/api.js';

export default function SessionsPage({
  sessions,
  providers,
  defaultPrompt,
  onRefresh,
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('create');
  const [editingSession, setEditingSession] = useState(null);
  const [connectSessionId, setConnectSessionId] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [notice, setNotice] = useState('');

  const activeConnectSession = sessions.find((s) => s.id === connectSessionId) || null;

  const handleSaveSession = async (form, mode) => {
    if (mode === 'create') {
      await apiRequest('/api/sessions', { method: 'POST', body: form });
      setNotice(`Sesi "${form.display_name}" dengan Bot AI "${form.bot_name}" berhasil dibuat.`);
    } else {
      await apiRequest(`/api/sessions/${form.id}`, { method: 'PUT', body: form });
      setNotice(`Pengaturan sesi "${form.id}" berhasil diperbarui.`);
    }
    await onRefresh();
  };

  const handleToggleBot = async (session) => {
    setBusyId(session.id);
    try {
      await apiRequest(`/api/sessions/${session.id}`, {
        method: 'PUT',
        body: { bot_enabled: !session.bot_enabled },
      });
      await onRefresh();
    } finally {
      setBusyId('');
    }
  };

  const handleConnect = async (sessionId) => {
    setBusyId(sessionId);
    try {
      await apiRequest(`/api/sessions/${sessionId}/connect`, { method: 'POST' });
      setConnectSessionId(sessionId);
      await onRefresh();
    } catch (err) {
      setNotice(`Gagal memulai sesi ${sessionId}: ${err.message}`);
    } finally {
      setBusyId('');
    }
  };

  const handleRequestPairingCode = async (sessionId, phoneNumber) => {
    const res = await apiRequest(`/api/sessions/${sessionId}/pairing-code`, {
      method: 'POST',
      body: { phoneNumber },
    });
    await onRefresh();
    return res;
  };

  const handleRestart = async (sessionId) => {
    setBusyId(sessionId);
    try {
      await apiRequest(`/api/sessions/${sessionId}/restart`, { method: 'POST' });
      setNotice(`Sesi "${sessionId}" sedang direstart...`);
      await onRefresh();
    } finally {
      setBusyId('');
    }
  };

  const handleLogoutWa = async (sessionId) => {
    if (!window.confirm(`Putuskan & hapus tautan WhatsApp sesi "${sessionId}"?`)) return;
    setBusyId(sessionId);
    try {
      await apiRequest(`/api/sessions/${sessionId}/logout`, { method: 'POST' });
      setNotice(`Sesi "${sessionId}" berhasil diputuskan.`);
      await onRefresh();
    } finally {
      setBusyId('');
    }
  };

  const handleDelete = async (sessionId) => {
    if (!window.confirm(`Hapus permanen sesi "${sessionId}" beserta riwayat pesannya?`)) return;
    setBusyId(sessionId);
    try {
      await apiRequest(`/api/sessions/${sessionId}`, { method: 'DELETE' });
      setNotice(`Sesi "${sessionId}" dihapus.`);
      await onRefresh();
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Manajemen Multi-Sesi WhatsApp</h2>
          <p className="text-xs text-slate-400">
            Tambahkan banyak nomor WhatsApp sekaligus, masing-masing dengan Nama Bot AI &amp; Gelar CS yang berbeda.
          </p>
        </div>

        <button
          onClick={() => {
            setModalMode('create');
            setEditingSession(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 hover:opacity-95"
        >
          <Plus className="h-4 w-4" />
          Tambah Sesi WhatsApp
        </button>
      </div>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2.5 text-xs text-cyan-200">
          <span>{notice}</span>
          <button onClick={() => setNotice('')} className="text-cyan-300 hover:text-white font-bold">
            &times;
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {sessions.map((s) => {
          const isConnected = s.liveStatus === 'connected';
          const isBusy = busyId === s.id;
          return (
            <div
              key={s.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/85 p-5 shadow-lg space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${
                          isConnected
                            ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                            : s.liveStatus === 'qr' || s.liveStatus === 'connecting' || s.liveStatus === 'reconnecting'
                            ? 'bg-amber-400 animate-pulse'
                            : 'bg-slate-600'
                        }`}
                      />
                      <h3 className="text-base font-bold text-white">{s.display_name}</h3>
                    </div>
                    <p className="mt-0.5 text-xs font-mono text-slate-400">
                      ID: {s.id} • WA: {s.phone_number || 'Belum terhubung'} • Status: {s.liveStatus}
                    </p>
                  </div>

                  <button
                    onClick={() => handleToggleBot(s)}
                    disabled={isBusy}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                      s.bot_enabled
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border-slate-700 bg-slate-950 text-slate-400'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    {s.bot_enabled ? 'Bot AI ON' : 'Bot AI OFF'}
                  </button>
                </div>

                {/* Bot Identity Box */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <Bot className="h-4 w-4 text-cyan-400 shrink-0" />
                    <span className="font-bold text-cyan-300">{s.bot_name}</span>
                    <span className="text-slate-500">|</span>
                    <span className="text-slate-300 truncate">{s.bot_title}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400">
                    <span>
                      Provider: <strong className="text-slate-200">{s.ai_provider}</strong> ({s.ai_model})
                    </span>
                    <span>
                      Chat Hari Ini: <strong className="text-slate-200">{s.incomingToday}</strong> masuk /{' '}
                      <strong className="text-emerald-300">{s.botRepliesToday}</strong> dibalas AI
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-slate-800/80 pt-3">
                {!isConnected ? (
                  <button
                    onClick={() => handleConnect(s.id)}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    Hubungkan (QR / Kode)
                  </button>
                ) : (
                  <button
                    onClick={() => handleRestart(s.id)}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Restart
                  </button>
                )}

                <button
                  onClick={() => {
                    setModalMode('edit');
                    setEditingSession(s);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Bot AI
                </button>

                {(isConnected || s.phone_number) && (
                  <button
                    onClick={() => handleLogoutWa(s.id)}
                    disabled={isBusy}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Putus WA
                  </button>
                )}

                <button
                  onClick={() => handleDelete(s.id)}
                  disabled={isBusy}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <SessionModal
        open={modalOpen}
        mode={modalMode}
        initialSession={editingSession}
        providers={providers}
        defaultPrompt={defaultPrompt}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveSession}
      />

      <ConnectModal
        session={activeConnectSession}
        onClose={() => setConnectSessionId(null)}
        onStartQr={handleConnect}
        onRequestPairingCode={handleRequestPairingCode}
      />
    </div>
  );
}
