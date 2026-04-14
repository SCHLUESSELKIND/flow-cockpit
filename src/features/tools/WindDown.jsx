import { useState, useEffect } from 'react';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { getTypeConfig } from '../../utils/typeConfig';
import { db } from '../../core/db';
import Card from '../../design/Card';
import EveningReview from '../checkin/EveningReview';

export default function WindDown() {
  const { t } = useT();
  const profile = useStore(s => s.profile);
  const config = getTypeConfig(profile?.type);
  const [showReview, setShowReview] = useState(false);
  const [phase, setPhase] = useState(null); // null, 90, 60, 30, 15

  // Check wind-down phase based on target sleep time
  useEffect(() => {
    const checkPhase = async () => {
      const sleepRecord = await db.settings.where('key').equals('sleep_target').first();
      const settings = sleepRecord?.value;
      if (!settings) return;

      const parts = settings.split(':');
      if (parts.length < 2) return;
      const hours = parseInt(parts[0], 10);
      const minutes = parseInt(parts[1], 10);
      if (isNaN(hours) || isNaN(minutes)) return;
      const now = new Date();
      const target = new Date();
      target.setHours(hours, minutes, 0, 0);

      const diffMin = (target - now) / 60000;

      if (diffMin <= 15 && diffMin > 0) setPhase(15);
      else if (diffMin <= 30 && diffMin > 15) setPhase(30);
      else if (diffMin <= 60 && diffMin > 30) setPhase(60);
      else if (diffMin <= config.windDownLead && diffMin > 60) setPhase(90);
      else setPhase(null);
    };

    checkPhase();
    const interval = setInterval(checkPhase, 60000);
    return () => clearInterval(interval);
  }, [config.windDownLead]);

  if (!phase) return null;

  const messages = {
    90: { emoji: '🌅', text: t('tools.windDown.90'), color: 'var(--signal)' },
    60: { emoji: '📱', text: t('tools.windDown.60'), color: 'var(--purple)' },
    30: { emoji: '🌙', text: t('tools.windDown.30'), color: 'var(--blue)' },
    15: { emoji: '😴', text: t('tools.windDown.15'), color: 'var(--teal)' },
  };

  const msg = messages[phase];

  return (
    <>
      <Card accent={msg.color} style={{ background: `color-mix(in srgb, ${msg.color} 3%, transparent)` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 24 }}>{msg.emoji}</span>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: msg.color }}>{t('tools.windDown.title')}</div>
            <div style={{ fontSize: 13, color: 'var(--t2)' }}>{msg.text}</div>
          </div>
        </div>
        {phase <= 60 && (
          <button onClick={() => setShowReview(true)} style={{
            marginTop: 8, padding: '8px 14px', borderRadius: 6, border: 'none', cursor: 'pointer',
            background: `color-mix(in srgb, ${msg.color} 10%, transparent)`, color: msg.color, fontSize: 12, fontWeight: 600,
          }}>
            {t('tools.windDown.startReview')}
          </button>
        )}
      </Card>
      <EveningReview open={showReview} onClose={() => setShowReview(false)} />
    </>
  );
}
