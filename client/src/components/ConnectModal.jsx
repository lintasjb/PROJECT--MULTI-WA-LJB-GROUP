import { useState } from 'react';
import { CheckCircle2, KeyRound, QrCode, RefreshCw, X } from 'lucide-react';

export default function ConnectModal({
  session,
  onClose,
  onStartQr,
  onRequestPairingCode,
}) {
  const [tab, setTab] = useState('qr');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [pairingCode, setPairingCode] = useState(session?.pairingCode || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!session) return null;

  const isConnected = session.liveStatus === 'connected';

  const handlePairing = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await onRequestPairingCode(session.id, phoneNumber);
      setPairingCode(res.pairingCode);
    } catch (err) {
      setError(err.message || 'Gagal meminta pairing code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-white">
              Hubungkan WhatsApp: {session.display_name}
            </h3>
            <p className="text-xs text-slate-400">
              Bot AI: <span className="text-cyan-300 font-semibold">{session.bot_name}</span> • {session.bot_title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isConnected ? (
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center space-y-2">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
              <p className="text-base font-bold text-emerald-200">WhatsApp Terhubung!</p>
              <p className="text-xs text-emerald-300/80 font-mono">
                Nomor: {session.phone_number || 'Terdeteksi'}
              </p>
              <button
                onClick={onClose}
                className="mt-3 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
              >
                Selesai
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950 p-1 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setTab('qr')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${
                    tab === 'qr'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <QrCode className="h-4 w-4" />
                  Scan QR Code
                </button>
                <button
                  type="button"
                  onClick={() => setTab('pairing')}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${
                    tab === 'pairing'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <KeyRound className="h-4 w-4" />
                  Kode Tautan (HP)
                </button>
              </div>

              {tab === 'qr' && (
                <div className="flex flex-col items-center space-y-3 text-center">
                  {session.qrDataUrl ? (
                    <div className="rounded-2xl bg-white p-3 shadow-lg">
                      <img
                        src={session.qrDataUrl}
                        alt="QR WhatsApp"
                        className="h-56 w-56 object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex h-56 w-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-950 text-slate-400 p-4">
                      <RefreshCw className="h-7 w-7 animate-spin text-cyan-400 mb-2" />
                      <p className="text-xs">
                        {session.liveStatus === 'connecting'
                          ? 'Membuat QR Code WhatsApp...'
                          : 'Klik tombol di bawah untuk memunculkan QR Code.'}
                      </p>
                    </div>
                  )}

                  <p className="text-xs text-slate-400">
                    Buka WhatsApp di HP &rarr; Perangkat Tertaut &rarr; Tautkan Perangkat &rarr; Scan QR di atas.
                  </p>

                  <button
                    type="button"
                    onClick={() => onStartQr(session.id)}
                    className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/25"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Muat / Segarkan QR Code
                  </button>
                </div>
              )}

              {tab === 'pairing' && (
                <form onSubmit={handlePairing} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                      Nomor WhatsApp (awalan 62)
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="6281234567890"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm font-mono text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  {error && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
                      {error}
                    </div>
                  )}

                  {(pairingCode || session.pairingCode) && (
                    <div className="rounded-2xl border border-cyan-500/40 bg-cyan-500/10 p-4 text-center">
                      <p className="text-[11px] uppercase tracking-wider text-cyan-300 font-bold">
                        Masukkan Kode Ini di WhatsApp HP:
                      </p>
                      <p className="mt-1 text-2xl font-extrabold tracking-[0.25em] text-white font-mono">
                        {pairingCode || session.pairingCode}
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:opacity-95 disabled:opacity-50"
                  >
                    {loading ? 'Meminta Kode...' : 'Dapatkan Kode Tautan 8 Digit'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
