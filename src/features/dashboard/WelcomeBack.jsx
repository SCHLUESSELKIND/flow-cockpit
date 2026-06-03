import { useState, useMemo } from 'react';
import { useDB } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { todayKey } from '../../utils/formatters';
import { getTypeConfig } from '../../utils/typeConfig';
import Button from '../../design/Button';
import Card from '../../design/Card';

/**
 * Welcome Back screen after 7+ days of inactivity.
 * Anti-shame design: no guilt, just a warm re-entry.
 * Shows what's still open and suggests one easy next step.
 */
export default function WelcomeBack({ onDismiss }) {
  const { t } = useT();
  const { items: blocks } = useDB('blocks');
  const { items: projects } = useDB('pgs_projects');
  const profile = useStore(s => s.profile);
  const config = getTypeConfig(profile?.type);
  const toneKey = config.coachTone === 'warm_activating' ? 'i' : config.coachTone === 'direct_braking' ? 'hi' : 'c';

  const staleBlocks = useMemo(() => {
    const today = todayKey();
    return blocks.filter(b =>
      b.status === 'pending' && b.date !== today && b.date < today
    ).slice(0, 3);
  }, [blocks]);

  const activeProjects = projects.filter(p => p.gate === 'build').slice(0, 3);

  return (
    <div style={{ padding: '24px 16px', textAlign: 'center' }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>🌱</div>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)', marginBottom: 4 }}>
        {t('dashboard.welcomeBackTitle')}
      </h2>
      <p style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 20, lineHeight: 1.5 }}>
        {t(`dashboard.welcomeBackDesc_${toneKey}`)}
      </p>

      {/* What's still open */}
      {(staleBlocks.length > 0 || activeProjects.length > 0) && (
        <Card style={{ textAlign: 'left', marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--t2)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {t('dashboard.whereYouLeftOff')}
          </div>
          {staleBlocks.map(b => (
            <div key={b.id} style={{ fontSize: 12, color: 'var(--t1)', padding: '4px 0', display: 'flex', gap: 6, alignItems: 'center' }}>
              <span>⬜</span> {b.title}
            </div>
          ))}
          {activeProjects.map(p => (
            <div key={p.id} style={{ fontSize: 12, color: 'var(--t1)', padding: '4px 0', display: 'flex', gap: 6, alignItems: 'center' }}>
              <span>{p.icon || '🚀'}</span> {p.name}
              {p.milestone && <span style={{ fontSize: 10, color: 'var(--t3)' }}>— {p.milestone}</span>}
            </div>
          ))}
        </Card>
      )}

      <Button onClick={onDismiss} style={{ width: '100%' }}>
        {t('dashboard.letsGo')}
      </Button>
    </div>
  );
}
