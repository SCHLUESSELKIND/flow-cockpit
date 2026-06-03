import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './design/global.css';
import AuthProvider from './core/AuthProvider';
import { I18nProvider } from './core/i18n';

import ErrorBoundary from './design/ErrorBoundary';
import NotFound from './design/NotFound';
import AuthGuard from './features/auth/AuthGuard';
import ProfileGuard from './features/auth/ProfileGuard';
import PaywallGate from './features/auth/PaywallGate';

/* Lazy-loaded page components */
const AppLayout = lazy(() => import('./App'));
const LoginPage = lazy(() => import('./features/auth/LoginPage'));
const SignupPage = lazy(() => import('./features/auth/SignupPage'));
const OnboardingWelcome = lazy(() => import('./features/onboarding/OnboardingWelcome'));
const TypeSelect = lazy(() => import('./features/onboarding/TypeSelect'));
const TypeResult = lazy(() => import('./features/onboarding/TypeResult'));
const DashboardPage = lazy(() => import('./features/dashboard/DashboardPage'));
const TodayFlow = lazy(() => import('./features/today/TodayFlow'));
const CoachPanel = lazy(() => import('./features/coach/CoachPanel'));
const ShiftPage = lazy(() => import('./features/shift/ShiftPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));
const PgsProjectsPage = lazy(() => import('./features/projects-pgs/PgsProjectsPage'));
const NowPage = lazy(() => import('./features/progress/NowPage'));
const BrainDumpsPage = lazy(() => import('./features/brain-dump/BrainDumpsPage'));
const Impressum = lazy(() => import('./features/legal/Impressum'));
const Datenschutz = lazy(() => import('./features/legal/Datenschutz'));
const AGB = lazy(() => import('./features/legal/AGB'));

function LoadingScreen() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '100vh',
      background: 'var(--void, #0A0C11)',
      color: 'var(--t2, #9A978F)',
      fontFamily: 'var(--font, sans-serif)',
      fontSize: '14px',
      letterSpacing: '0.05em',
    }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{
          width: 32,
          height: 32,
          border: '2px solid var(--border, #1C2030)',
          borderTop: '2px solid var(--signal, #D4A24A)',
          borderRadius: '50%',
          animation: 'fc-spin 0.8s linear infinite',
          margin: '0 auto 12px',
        }} />
        <style>{`@keyframes fc-spin { to { transform: rotate(360deg); } }`}</style>
        <span>{(() => {
          const l = (navigator.language || '').toLowerCase();
          return l.startsWith('es') ? 'Cargando...' : l.startsWith('de') ? 'Laden...' : 'Loading...';
        })()}</span>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
    <BrowserRouter basename={import.meta.env.VITE_CAP ? '' : '/app'}>
      <I18nProvider>
      <AuthProvider>
        <Suspense fallback={<LoadingScreen />}>
        <Routes>
          {/* Public */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />

          {/* Onboarding */}
          <Route path="/onboarding" element={<AuthGuard><OnboardingWelcome /></AuthGuard>} />
          <Route path="/assessment" element={<AuthGuard><TypeSelect /></AuthGuard>} />
          <Route path="/type-result" element={<AuthGuard><TypeResult /></AuthGuard>} />

          {/* Main App */}
          <Route element={<AuthGuard><ProfileGuard><AppLayout /></ProfileGuard></AuthGuard>}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/heute" element={<TodayFlow />} />
            <Route path="/now" element={<PaywallGate feature="Now — Progress System"><NowPage /></PaywallGate>} />
            <Route path="/dumps" element={<BrainDumpsPage />} />
            <Route path="/coach" element={<CoachPanel />} />
            <Route path="/shift" element={<ShiftPage />} />
            <Route path="/more" element={<SettingsPage />} />
            <Route path="/projects" element={<PgsProjectsPage />} />
          </Route>

          {/* Legal */}
          <Route path="/impressum" element={<Impressum />} />
          <Route path="/datenschutz" element={<Datenschutz />} />
          <Route path="/agb" element={<AGB />} />

          {/* Catch-all */}
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </AuthProvider>
      </I18nProvider>
    </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);
