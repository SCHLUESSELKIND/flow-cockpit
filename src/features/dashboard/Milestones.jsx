import { useMemo } from 'react';
import { useDB } from '../../core/hooks';
import { useT } from '../../core/i18n';

const MILESTONES = [
  { id: 'streak7', check: (s) => s.currentStreak >= 7, icon: '🔥' },
  { id: 'streak30', check: (s) => s.currentStreak >= 30, icon: '💎' },
  { id: 'blocks10', check: (s) => s.totalBlocks >= 10, icon: '🧱' },
  { id: 'blocks50', check: (s) => s.totalBlocks >= 50, icon: '🏗️' },
  { id: 'blocks100', check: (s) => s.totalBlocks >= 100, icon: '🏆' },
  { id: 'dumps10', check: (s) => s.totalDumps >= 10, icon: '🧠' },
  { id: 'checkins30', check: (s) => s.totalCheckins >= 30, icon: '✅' },
];

export default function Milestones() {
  const { t } = useT();
  const { items: blocks } = useDB('blocks');
  const { items: brainDumps } = useDB('brain_dumps');
  const { items: checkIns } = useDB('check_ins');
  const { items: streaks } = useDB('streaks');

  const stats = useMemo(() => {
    const totalBlocks = blocks.filter(b => b.status === 'done').length;
    const totalDumps = brainDumps.length;
    const totalCheckins = checkIns.length;
    const currentStreak = streaks[0]?.current || 0;

    return { totalBlocks, totalDumps, totalCheckins, currentStreak };
  }, [blocks, brainDumps, checkIns, streaks]);

  const badges = useMemo(() =>
    MILESTONES.map(m => ({
      ...m,
      label: t(`milestones.${m.id}`),
      earned: m.check(stats),
    })),
  [stats, t]);

  const earnedCount = badges.filter(b => b.earned).length;

  if (earnedCount === 0) return null;

  return (
    <div style={{
      display: 'flex', gap: 8, overflowX: 'auto',
      padding: '2px 0', marginBottom: 10,
      WebkitOverflowScrolling: 'touch',
      scrollbarWidth: 'none',
    }}>
      {badges.map(b => (
        <div key={b.id} style={{
          minWidth: 60, maxWidth: 70, flexShrink: 0,
          padding: '8px 4px',
          borderRadius: 10,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          textAlign: 'center',
          opacity: b.earned ? 1 : 0.3,
        }}>
          <div style={{ fontSize: 24, lineHeight: 1 }}>
            {b.earned ? b.icon : '🔒'}
          </div>
          <div style={{
            fontSize: 8, fontWeight: 600, color: 'var(--t2)',
            marginTop: 4, lineHeight: 1.2,
            overflow: 'hidden', textOverflow: 'ellipsis',
            display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical',
          }}>
            {b.label}
          </div>
        </div>
      ))}
    </div>
  );
}
