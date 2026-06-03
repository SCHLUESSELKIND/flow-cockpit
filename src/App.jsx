import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { applyDailyTheme } from './design/daily';
import BottomNav from './design/BottomNav';
import FAB from './design/FAB';
import NotificationScheduler from './core/NotificationScheduler';
import { useAuth, useEncryption, useSubscription, useProfile } from './core/hooks';
import { useT } from './core/i18n';
import { useRegisterSW } from 'virtual:pwa-register/react';

export default function AppLayout() {
  useAuth();
  useEncryption();
  useSubscription();
  useProfile();
  const location = useLocation();
  const { t } = useT();

  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  const rootRef = useRef(null);

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Daily Design — re-skin the surface once per calendar day (stable skeleton, fresh skin):
  // accent + typeface + ambient. Set on <html> so body's font-family re-resolves app-wide.
  useEffect(() => {
    applyDailyTheme();
  }, []);

  return (
    <div ref={rootRef} style={{ maxWidth: 430, margin: '0 auto', minHeight: '100vh', background: 'var(--void)', position: 'relative' }}>
      {/* Daily Signal ambient layer */}
      <div className="fc-ambient" aria-hidden="true" />
      {/* Skip to content */}
      <a href="#fc-main" className="fc-skip-link" style={{
        position: 'absolute', left: -9999, top: 0, zIndex: 10000,
        padding: '8px 16px', background: 'var(--signal)', color: 'var(--void)',
        fontSize: 13, fontWeight: 600, borderRadius: '0 0 8px 0',
      }}>
        {t('common.skipToContent') || 'Skip to content'}
      </a>

      {/* PWA Update Banner */}
      {needRefresh && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, zIndex: 9999,
          maxWidth: 430, margin: '0 auto',
          padding: '10px 16px',
          background: 'var(--signal)',
          color: 'var(--void)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          fontSize: 13, fontWeight: 600,
        }}>
          <span>{t('app.updateAvailable')}</span>
          <button onClick={() => updateServiceWorker(true)} style={{
            background: 'var(--void)', color: 'var(--signal)', border: 'none',
            padding: '6px 14px', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer',
          }}>
            {t('app.updateNow')}
          </button>
        </div>
      )}

      <NotificationScheduler />
      <main id="fc-main" key={location.pathname} className="fc-page-enter" style={{ position: 'relative', zIndex: 1, paddingBottom: 72, paddingTop: 'max(16px, env(safe-area-inset-top))' }}>
        <Outlet />
      </main>
      <FAB />
      <BottomNav />

      {/* Medical disclaimer footer */}
      <div style={{
        position: 'fixed', bottom: 56, left: 0, right: 0,
        maxWidth: 430, margin: '0 auto',
        padding: '4px 12px',
        background: 'var(--deep)',
        borderTop: '1px solid var(--border)',
        fontSize: 9,
        color: 'var(--t3)',
        textAlign: 'center',
        lineHeight: 1.3,
        zIndex: 998,
      }}>
        {t('app.disclaimer')}
      </div>
    </div>
  );
}
