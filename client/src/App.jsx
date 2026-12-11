import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import Layout from './components/Layout.jsx';
import {
  apiRequest,
  getStoredToken,
  onUnauthorized,
  setStoredToken,
} from './lib/api.js';
import DashboardPage from './pages/DashboardPage.jsx';
import InboxPage from './pages/InboxPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ProvidersPage from './pages/ProvidersPage.jsx';
import SessionsPage from './pages/SessionsPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import TrainingPage from './pages/TrainingPage.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sessions, setSessions] = useState([]);
  const [defaultPrompt, setDefaultPrompt] = useState('');
  const [providers, setProviders] = useState([]);
  const [overview, setOverview] = useState(null);
  const [socket, setSocket] = useState(null);
  const [socketConnected, setSocketConnected] = useState(false);

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken('');
    setUser(null);
  }, []);

  useEffect(() => {
    onUnauthorized(() => {
      setStoredToken('');
      setUser(null);
    });

    apiRequest('/api/auth/me')
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        setUser(null);
      })
      .finally(() => {
        setCheckingAuth(false);
      });
  }, []);

  const refreshCoreData = useCallback(async () => {
    if (!user) return;
    const [sessData, provData, ovData] = await Promise.all([
      apiRequest('/api/sessions'),
      apiRequest('/api/providers'),
      apiRequest('/api/system/overview'),
    ]);
    setSessions(sessData.sessions || []);
    setDefaultPrompt(sessData.defaultPrompt || '');
    setProviders(provData.providers || []);
    setOverview(ovData);
  }, [user]);

  useEffect(() => {
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    refreshCoreData().catch(() => {});

    const s = io({
      auth: { token: getStoredToken() },
      withCredentials: true,
    });

    s.on('connect', () => setSocketConnected(true));
    s.on('disconnect', () => setSocketConnected(false));

    s.on('session:status', ({ sessionId, status, phoneNumber }) => {
      setSessions((prev) =>
        prev.map((item) =>
          item.id === sessionId
            ? {
                ...item,
                liveStatus: status,
                phone_number: phoneNumber || item.phone_number,
                qrDataUrl: status === 'connected' ? null : item.qrDataUrl,
              }
            : item
        )
      );
      apiRequest('/api/system/overview')
        .then(setOverview)
        .catch(() => {});
    });

    s.on('session:qr', ({ sessionId, qrDataUrl }) => {
      setSessions((prev) =>
        prev.map((item) =>
          item.id === sessionId ? { ...item, liveStatus: 'qr', qrDataUrl } : item
        )
      );
    });

    s.on('session:pairing', ({ sessionId, pairingCode }) => {
      setSessions((prev) =>
        prev.map((item) =>
          item.id === sessionId ? { ...item, pairingCode } : item
        )
      );
    });

    s.on('message:new', () => {
      apiRequest('/api/system/overview')
        .then(setOverview)
        .catch(() => {});
    });

    setSocket(s);

    const interval = setInterval(() => {
      apiRequest('/api/system/overview')
        .then(setOverview)
        .catch(() => {});
    }, 30000);

    return () => {
      clearInterval(interval);
      s.disconnect();
    };
  }, [user, refreshCoreData]);

  if (checkingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Memuat panel LintasJB Group...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={(u) => setUser(u)} />;
  }

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      user={user}
      socketConnected={socketConnected}
      onLogout={handleLogout}
    >
      {activeTab === 'dashboard' && (
        <DashboardPage
          user={user}
          overview={overview}
          sessions={sessions}
          onNavigate={setActiveTab}
        />
      )}
      {activeTab === 'sessions' && (
        <SessionsPage
          sessions={sessions}
          providers={providers}
          defaultPrompt={defaultPrompt}
          onRefresh={refreshCoreData}
        />
      )}
      {activeTab === 'inbox' && (
        <InboxPage sessions={sessions} socket={socket} />
      )}
      {activeTab === 'training' && <TrainingPage sessions={sessions} />}
      {activeTab === 'providers' && (
        <ProvidersPage providers={providers} onRefresh={refreshCoreData} />
      )}
      {activeTab === 'settings' && (
        <SettingsPage
          overview={overview}
          socket={socket}
          onPasswordChanged={() =>
            setUser((prev) => (prev ? { ...prev, mustChangePassword: false } : prev))
          }
        />
      )}
    </Layout>
  );
}
