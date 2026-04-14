import { useState } from 'react';
import { useT } from '../../core/i18n';
import CoachPage from './CoachPage';
import Mirror from '../tools/Mirror';

const MODES = [
  { id: 'ask', emoji: '💬' },
  { id: 'stuck', emoji: '🧊' },
  { id: 'reflect', emoji: '🪞' },
];

export default function CoachPanel() {
  const { t } = useT();
  const [mode, setMode] = useState('ask');

  const modeLabels = {
    ask: t('coach.modes.ask'),
    stuck: t('coach.modes.stuck'),
    reflect: t('coach.modes.reflect'),
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 72px)' }}>
      {/* Mode Tabs */}
      <div style={{ display: 'flex', gap: 4, padding: '8px 12px 0', flexShrink: 0 }}>
        {MODES.map(m => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            style={{
              flex: 1, padding: '8px 4px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: mode === m.id ? 'var(--signal)' : 'var(--surface)',
              color: mode === m.id ? 'var(--void)' : 'var(--t2)',
              fontSize: 11, fontWeight: 700,
              borderWidth: 1, borderStyle: 'solid',
              borderColor: mode === m.id ? 'var(--signal)' : 'var(--border)',
            }}
          >
            {m.emoji} {modeLabels[m.id]}
          </button>
        ))}
      </div>

      {/* Content */}
      {mode === 'ask' && <CoachPage />}

      {mode === 'stuck' && <CoachPage initialPrompt="stuck" />}

      {mode === 'reflect' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px' }}>
          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em' }}>
              {t('coach.modes.reflectLabel')}
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>
              {t('coach.modes.reflectTitle')}
            </h2>
            <p style={{ fontSize: 12, color: 'var(--t3)', marginTop: 4, lineHeight: 1.5 }}>
              {t('coach.modes.reflectDesc')}
            </p>
          </div>
          <Mirror />
        </div>
      )}
    </div>
  );
}
