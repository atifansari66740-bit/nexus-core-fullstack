import { useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { NexusProvider } from './context/NexusContext';
import AppShell from './components/layout/AppShell';
import Overview from './pages/Overview';
import Analytics from './pages/Analytics';
import DataExplorer from './pages/DataExplorer';
import Infrastructure from './pages/Infrastructure';
import AIIntelligence from './pages/AIIntelligence';
import ApiLogs from './pages/ApiLogs';
import TeamsAccess from './pages/TeamsAccess';
import AuditTrail from './pages/AuditTrail';
import Notifications from './pages/Notifications';
import Integrations from './pages/Integrations';
import Settings from './pages/Settings';

function applySavedAppearance() {
  try {
    const raw = localStorage.getItem('nexusCoreExtendedSettings_v1');
    if (!raw) return;
    const saved = JSON.parse(raw);
    const app = saved?.appearance;
    if (!app) return;
    document.body.classList.remove(
      'theme-midnight',
      'theme-light',
      'accent-blue',
      'accent-purple',
      'accent-amber',
      'density-compact',
      'motion-reduced'
    );
    if (app.theme === 'midnight') document.body.classList.add('theme-midnight');
    if (app.theme === 'light') document.body.classList.add('theme-light');
    if (app.accent === 'blue') document.body.classList.add('accent-blue');
    if (app.accent === 'purple') document.body.classList.add('accent-purple');
    if (app.accent === 'amber') document.body.classList.add('accent-amber');
    if (app.density === 'compact') document.body.classList.add('density-compact');
    if (app.reduceMotion) document.body.classList.add('motion-reduced');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        app.theme === 'light'
          ? '#eef2f7'
          : app.theme === 'midnight'
          ? '#050816'
          : '#080b12'
      );
    }
  } catch {
    // ignore storage read errors
  }
}

applySavedAppearance();

function ProtectedApp() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-nexus-bg text-nexus-text flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-nexus-accent border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-nexus-muted">Verifying secure session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Overview />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/data" element={<DataExplorer />} />
        <Route path="/infrastructure" element={<Infrastructure />} />
        <Route path="/ai" element={<AIIntelligence />} />
        <Route path="/logs" element={<ApiLogs />} />
        <Route path="/team" element={<TeamsAccess />} />
        <Route path="/audit" element={<AuditTrail />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/integrations" element={<Integrations />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  useEffect(() => {
    applySavedAppearance();
  }, []);

  return (
    <AuthProvider>
      <UserScopedNexusProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/*" element={<ProtectedApp />} />
          </Routes>
        </BrowserRouter>
      </UserScopedNexusProvider>
    </AuthProvider>
  );
}

function UserScopedNexusProvider({ children }) {
  const { user } = useAuth();
  return <NexusProvider key={user?.id || 'guest'}>{children}</NexusProvider>;
}
