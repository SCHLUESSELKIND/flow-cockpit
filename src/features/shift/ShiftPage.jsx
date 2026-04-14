import { useState } from 'react';
import { useT } from '../../core/i18n';
import WindDown from '../tools/WindDown';
import Unfreeze from '../tools/Unfreeze';
import Card from '../../design/Card';
import Button from '../../design/Button';

export default function ShiftPage() {
  const { t } = useT();
  const [showUnfreeze, setShowUnfreeze] = useState(false);

  return (
    <div style={{ padding: '16px 12px' }}>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {t('shift.title')}
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>
          {t('shift.title')}
        </h1>
        <p style={{ fontSize: 12, color: 'var(--t3)', marginTop: 4 }}>
          {t('nav.shift') || 'Zustandswechsel-Helfer'}
        </p>
      </div>

      {/* Wind Down — automatic phase detection */}
      <WindDown />

      {/* Wind Down info card (always visible) */}
      <Card style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 28 }}>🌙</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}>
              {t('shift.windDown')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 2, lineHeight: 1.4 }}>
              {t('shift.windDownDesc')}
            </div>
          </div>
        </div>
        <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 8, fontStyle: 'italic' }}>
          {t('shift.windDownAuto') || 'Aktiviert sich automatisch basierend auf deiner Schlafenszeit.'}
        </div>
      </Card>

      {/* Power Up / Unfreeze */}
      <Card
        style={{ marginBottom: 12, cursor: 'pointer', border: '1px solid color-mix(in srgb, var(--signal) 20%, transparent)' }}
        onClick={() => setShowUnfreeze(true)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 28 }}>🔓</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}>
              {t('shift.powerUp')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--t3)', marginTop: 2, lineHeight: 1.4 }}>
              {t('shift.powerUpDesc')}
            </div>
          </div>
          <div style={{ fontSize: 20, color: 'var(--signal)' }}>→</div>
        </div>
      </Card>

      {showUnfreeze && <Unfreeze open={showUnfreeze} onClose={() => setShowUnfreeze(false)} />}
    </div>
  );
}
