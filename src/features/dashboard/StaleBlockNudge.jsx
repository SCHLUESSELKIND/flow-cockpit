import { useMemo } from 'react';
import { useDB } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { todayKey } from '../../utils/formatters';
import { getTypeConfig } from '../../utils/typeConfig';
import Card from '../../design/Card';

/**
 * Task Abandonment Detection (heuristic, not ML).
 * Shows a gentle nudge for blocks that are > 3 days old and never started.
 * No shame — offers actionable choices: do it, reschedule, or let go.
 */
export default function StaleBlockNudge({ onReschedule, onDelete }) {
  const { t } = useT();
  const { items: blocks, update, remove } = useDB('blocks');
  const profile = useStore(s => s.profile);
  const config = getTypeConfig(profile?.type);
  // ADHD-I: gentle activation, ADHD-HI: direct decision, ADHD-C: balanced
  const toneKey = config.coachTone === 'warm_activating' ? 'i' : config.coachTone === 'direct_braking' ? 'hi' : 'c';

  const staleBlocks = useMemo(() => {
    const today = new Date(todayKey());
    return blocks.filter(b => {
      if (b.status !== 'pending') return false;
      if (!b.date) return false;
      const blockDate = new Date(b.date);
      const daysDiff = Math.round((today - blockDate) / (1000 * 60 * 60 * 24));
      return daysDiff >= 3;
    }).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3);
  }, [blocks]);

  if (staleBlocks.length === 0) return null;

  const handleReschedule = async (block) => {
    await update({ ...block, date: todayKey() });
  };

  const handleLetGo = async (block) => {
    await remove(block.id);
  };

  return (
    <Card style={{ marginBottom: 10, border: '1px solid color-mix(in srgb, var(--signal) 20%, transparent)' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--signal)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
        <span>📦</span> {t('dashboard.staleBlocks')}
      </div>
      <div style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 10 }}>
        {t(`dashboard.staleBlocksHint_${toneKey}`)}
      </div>
      {staleBlocks.map(b => {
        const daysDiff = Math.round((new Date(todayKey()) - new Date(b.date)) / (1000 * 60 * 60 * 24));
        return (
          <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {b.title}
              </div>
              <div style={{ fontSize: 10, color: 'var(--t3)' }}>
                {t('dashboard.daysAgo', { days: daysDiff })}
              </div>
            </div>
            <button onClick={() => handleReschedule(b)} style={{
              padding: '4px 8px', borderRadius: 4, border: '1px solid var(--border)',
              background: 'var(--surface)', color: 'var(--teal)', fontSize: 10, fontWeight: 600, cursor: 'pointer',
            }}>
              {t('dashboard.reschedule')}
            </button>
            <button onClick={() => handleLetGo(b)} style={{
              padding: '4px 8px', borderRadius: 4, border: 'none',
              background: 'transparent', color: 'var(--t3)', fontSize: 10, cursor: 'pointer',
            }}>
              {t('dashboard.letGo')}
            </button>
          </div>
        );
      })}
    </Card>
  );
}
