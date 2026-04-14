import { useMemo } from 'react';
import Card from '../../design/Card';
import { useT } from '../../core/i18n';

/**
 * Compassionate streak display (Finch model):
 * - Active streak: flame + count
 * - 1-day gap with streak >= 3: auto-freeze (preserves streak, shows ice crystal)
 * - 1-day gap with streak < 3: welcome back message
 * - 2+ day gap: welcome back message (streak resets)
 */
export default function StreakFlame({ streak }) {
  const { t } = useT();

  const state = useMemo(() => {
    const current = streak.current || 0;
    const lastActive = streak.last_active_date;
    const freezeUsed = streak.freeze_used || false;

    if (!lastActive) {
      return { mode: 'active', count: current };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lastDate = new Date(lastActive);
    lastDate.setHours(0, 0, 0, 0);
    const diffDays = Math.round((today - lastDate) / (1000 * 60 * 60 * 24));

    // Active today or yesterday (streak still live)
    if (diffDays <= 1) {
      return { mode: 'active', count: current, freezeUsed };
    }

    // Missed exactly 1 day
    if (diffDays === 2) {
      // Auto-freeze: had streak >= 3 and haven't used freeze yet
      if (current >= 3 && !freezeUsed) {
        return { mode: 'frozen', count: current };
      }
      // Otherwise: welcome back
      return { mode: 'welcome_back', count: 0 };
    }

    // Missed 2+ days: streak broken
    return { mode: 'welcome_back', count: 0 };
  }, [streak]);

  if (state.mode === 'frozen') {
    return (
      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 28, position: 'relative' }}>
            <span role="img" aria-label="flame">🔥</span>
            <span style={{ position: 'absolute', top: -4, right: -12, fontSize: 14 }} role="img" aria-label="freeze">❄️</span>
          </div>
          <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)', marginTop: 2 }}>
            {state.count}
          </div>
          <div style={{ fontSize: 9, color: 'var(--t3)' }}>{t('dashboard.daysStreak')}</div>
          <div style={{ fontSize: 8, color: 'var(--teal)', marginTop: 2, fontWeight: 600 }}>
            {t('dashboard.streakFrozen')}
          </div>
        </div>
      </Card>
    );
  }

  if (state.mode === 'welcome_back') {
    return (
      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
          <div style={{ fontSize: 22 }}>🌱</div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--t1)', marginTop: 2, lineHeight: 1.3 }}>
            {t('dashboard.welcomeBack')}
          </div>
          <div style={{ fontSize: 9, color: 'var(--t3)', marginTop: 2, lineHeight: 1.3 }}>
            {t('dashboard.freshStart')}
          </div>
        </div>
      </Card>
    );
  }

  // Default: active streak
  return (
    <Card>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ fontSize: 28 }}>🔥</div>
        <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)', marginTop: 2 }}>
          {state.count}
        </div>
        <div style={{ fontSize: 9, color: 'var(--t3)' }}>{t('dashboard.daysStreak')}</div>
      </div>
    </Card>
  );
}
