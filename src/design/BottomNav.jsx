import { useNavigate, useLocation } from 'react-router-dom';
import { useT } from '../core/i18n';

// Nav tuned for the Progress System: "Now" replaces "Shift" as a primary tab —
// Shift (Zustandswechsel) is still routable at /shift and reachable from the dashboard;
// its reset purpose now lives inside Now's "Zu groß? / friction" flow. Easy to revert.
const tabDefs = [
  { id: 'now', path: '/now', icon: '◆', key: 'nav.now' },
  { id: 'heute', path: '/heute', icon: '📋', key: 'nav.heute' },
  { id: 'coach', path: '/coach', icon: '🧠', key: 'nav.coach' },
  { id: 'projects', path: '/projects', icon: '🚀', key: 'nav.projects' },
  { id: 'home', path: '/', icon: '🏠', key: 'nav.dashboard' },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useT();
  const tabs = tabDefs.map(tab => ({ ...tab, label: t(tab.key) }));

  return (
    <nav
      aria-label="Main navigation"
      style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        height: 56, background: 'var(--deep)',
        borderTop: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-around',
        zIndex: 1000,
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        maxWidth: 430, margin: '0 auto',
      }}
    >
      {tabs.map(tab => {
        const active = location.pathname === tab.path;
        return (
          <button
            key={tab.id}
            onClick={() => navigate(tab.path)}
            aria-current={active ? 'page' : undefined}
            aria-label={tab.label}
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              justifyContent: 'center',
              gap: 4, border: 'none', background: 'transparent',
              color: active ? 'var(--signal)' : 'var(--t3)',
              cursor: 'pointer', padding: '4px 12px', minWidth: 48, minHeight: 48,
              transition: 'color 0.15s',
            }}
          >
            <span style={{ fontSize: 20 }}>{tab.icon}</span>
            <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.04em' }}>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
