import {
  Activity,
  AlertTriangle,
  Bot,
  MessageCircle,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { formatUptime } from '../lib/api.js';

function StatusBadge({ status }) {
  const map = {
    connected: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    qr: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    connecting: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    reconnecting: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    logged_out: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    disconnected: 'bg-slate-800 text-slate-400 border-slate-700',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
        map[status] || map.disconnected
      }`}
    >
      {status}
    </span>
  );
}

export default function DashboardPage({
  user,
  overview,
  sessions,
  onNavigate,
}) {
  return (
    <div className="space-y-6">
      {user?.mustChangePassword && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-amber-200">
                Keamanan Akun: Anda masih menggunakan password default!
              </p>
              <p className="text-xs text-amber-300/80">
                Untuk menjaga keamanan panel 24 jam di VPS, segera ubah password admin sekarang.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('settings')}
            className="shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            Ubah Password
          </button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Sesi WhatsApp Aktif</span>
            <Smartphone className="h-5 w-5 text-emerald-400" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-white">
            {overview?.sessionsConnected ?? 0}
            <span className="text-base font-medium text-slate-500">
              {' '}
              / {overview?.sessionsTotal ?? sessions.length}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Multi-sesi berjalan paralel 24 jam
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Balasan AI Hari Ini</span>
            <MessageCircle className="h-5 w-5 text-cyan-400" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-white">
            {overview?.botRepliesToday ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Dari {overview?.incomingToday ?? 0} chat pelanggan masuk hari ini
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Koreksi &amp; Pengetahuan</span>
            <Sparkles className="h-5 w-5 text-violet-400" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-white">
            {overview?.activeCorrections ?? 0}
            <span className="text-sm font-medium text-slate-500">
              {' '}
              + {overview?.activeKnowledge ?? 0} KB
            </span>
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Aturan koreksi &amp; basis pengetahuan WiFi aktif
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">Kesehatan Server 24/7</span>
            <Activity className="h-5 w-5 text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-white font-mono">
            {formatUptime(overview?.uptimeSeconds ?? 0)}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            RAM: {overview?.memoryRssMb ?? 0} MB • {overview?.enabledProviders ?? 0} AI Provider aktif
          </p>
        </div>
      </div>

      {/* Live Sessions Summary */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Status Sesi WhatsApp &amp; Identitas Bot AI
            </h2>
            <p className="text-xs text-slate-400">
              Setiap sesi memiliki nama bot Customer Service &amp; mesin AI tersendiri.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onNavigate('training')}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
            >
              Uji &amp; Koreksi Bot AI
            </button>
            <button
              onClick={() => onNavigate('sessions')}
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950"
            >
              Kelola Sesi WA
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-white">{s.display_name}</p>
                  <p className="text-[11px] font-mono text-slate-500">
                    ID: {s.id} • {s.phone_number || 'Belum tertaut'}
                  </p>
                </div>
                <StatusBadge status={s.liveStatus} />
              </div>

              <div className="rounded-lg border border-slate-800/80 bg-slate-900/80 px-3 py-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-cyan-300">
                  <Bot className="h-3.5 w-3.5" />
                  <span>{s.bot_name}</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-[11px] font-normal text-slate-400 truncate">
                    {s.bot_title}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Engine: <span className="text-slate-200 font-mono">{s.ai_provider}</span> ({s.ai_model})
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
