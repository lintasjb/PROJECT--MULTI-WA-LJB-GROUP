import { useState } from 'react';
import {
  Bot,
  Cpu,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  Smartphone,
  Wifi,
  X,
} from 'lucide-react';
import BrandLogo from './BrandLogo.jsx';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'sessions', label: 'Sesi WhatsApp', icon: Smartphone },
  { id: 'inbox', label: 'Inbox & Koreksi', icon: MessageSquare },
  { id: 'training', label: 'Kustomisasi & Uji AI', icon: Bot },
  { id: 'providers', label: 'Bot AI Gratis', icon: Cpu },
  { id: 'settings', label: 'Pengaturan & Log', icon: Settings },
];

export default function Layout({
  activeTab,
  onTabChange,
  user,
  socketConnected,
  onLogout,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id) => {
    onTabChange(id);
    setMobileOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-slate-900/95 border-r border-slate-800/80 p-4">
      <div>
        <div className="mb-6 px-1">
          <BrandLogo />
        </div>

        <nav className="space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                  active
                    ? 'bg-gradient-to-r from-cyan-500/20 to-emerald-500/10 text-cyan-300 border border-cyan-500/30 shadow-sm'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-slate-800 pt-4">
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300 font-medium">
              <Wifi className="h-3.5 w-3.5 text-cyan-400" />
              Status Realtime
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                socketConnected
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  socketConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {socketConnected ? 'LIVE 24/7' : 'RECONNECT'}
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-400 truncate">
            Login: <span className="font-semibold text-slate-200">{user?.username}</span>
          </p>
        </div>

        <button
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar Panel
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-slate-800/80 bg-slate-900/60 px-4 lg:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-300 hover:bg-slate-800 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Panel'}
              </span>
              <span className="hidden sm:inline-block text-xs text-slate-500">
                • LintasJB Group Customer Service Center
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {user?.mustChangePassword && (
              <button
                onClick={() => handleSelect('settings')}
                className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
              >
                Ganti Password Default!
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
