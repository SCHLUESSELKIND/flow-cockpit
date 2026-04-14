import { useMemo } from 'react';
import { useDB } from '../../core/hooks';
import { useStore } from '../../core/store';
import Card from '../../design/Card';
import { getTypeConfig } from '../../utils/typeConfig';
import { useT } from '../../core/i18n';

export default function Mirror() {
  const { t } = useT();
  const { items: blocks } = useDB('blocks');
  const { items: moodLogs } = useDB('mood_log');
  const profile = useStore(s => s.profile);
  const config = getTypeConfig(profile?.type);

  const stats = useMemo(() => {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekStr = weekAgo.toISOString().split('T')[0];

    const weekBlocks = blocks.filter(b => b.date >= weekStr && b.status === 'done');
    const focusMin = weekBlocks.reduce((sum, b) => sum + (b.actual_min || b.estimated_min || 0), 0);

    // Estimation accuracy
    const accuracyBlocks = weekBlocks.filter(b => b.actual_min && b.estimated_min);
    const avgAccuracy = accuracyBlocks.length >= 2
      ? Math.round(accuracyBlocks.reduce((s, b) => s + (b.actual_min / b.estimated_min), 0) / accuracyBlocks.length * 100)
      : null;

    // Feedback breakdown
    const feedbackBlocks = weekBlocks.filter(b => b.feedback);
    const feedbackCounts = { good: 0, ok: 0, hard: 0 };
    feedbackBlocks.forEach(b => { if (feedbackCounts[b.feedback] !== undefined) feedbackCounts[b.feedback]++; });

    return {
      blocksDone: weekBlocks.length,
      focusMin,
      avgAccuracy,
      feedbackCounts,
      feedbackTotal: feedbackBlocks.length,
    };
  }, [blocks]);

  const moodDays = useMemo(() => {
    const dayLabels = [
      t('common.mon'), t('common.tue'), t('common.wed'),
      t('common.thu'), t('common.fri'), t('common.sat'), t('common.sun'),
    ];
    const now = new Date();
    const dayOfWeek = (now.getDay() + 6) % 7;
    const days = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - dayOfWeek + i);
      const dateStr = d.toISOString().slice(0, 10);

      // Find mood logs for this day, pick most recent
      const dayMoods = moodLogs
        .filter(m => m.created_at && m.created_at.startsWith(dateStr))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));

      days.push({
        label: dayLabels[i],
        emoji: dayMoods.length > 0 ? dayMoods[0].mood : null,
        isToday: dateStr === now.toISOString().slice(0, 10),
      });
    }
    return days;
  }, [moodLogs, t]);

  const hasMoodData = moodDays.some(d => d.emoji);

  return (
    <Card accent={config.color} style={{ background: config.color + '08' }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: config.color, marginBottom: 8 }}>
        {t('dashboard.rearview')}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', fontFamily: 'var(--mono)' }}>{stats.blocksDone}</div>
          <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('nav.blocks')}</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', fontFamily: 'var(--mono)' }}>{Math.round(stats.focusMin / 60)}h</div>
          <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.deepWork')}</div>
        </div>
      </div>

      {/* Estimation Accuracy + Feedback */}
      {(stats.avgAccuracy !== null || stats.feedbackTotal > 0) && (
        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
          {stats.avgAccuracy !== null && (
            <div style={{
              flex: 1, padding: '8px 10px', borderRadius: 8,
              background: stats.avgAccuracy > 120 || stats.avgAccuracy < 80 ? 'color-mix(in srgb, var(--signal) 8%, transparent)' : 'color-mix(in srgb, var(--green) 8%, transparent)',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'var(--mono)', color: stats.avgAccuracy > 120 ? 'var(--signal)' : 'var(--green)' }}>
                {stats.avgAccuracy}%
              </div>
              <div style={{ fontSize: 9, color: 'var(--t3)' }}>{t('mirror.accuracy')}</div>
            </div>
          )}
          {stats.feedbackTotal > 0 && (
            <div style={{ flex: 1, padding: '8px 10px', borderRadius: 8, background: 'var(--surface)', textAlign: 'center' }}>
              <div style={{ fontSize: 14, display: 'flex', justifyContent: 'center', gap: 4 }}>
                {stats.feedbackCounts.good > 0 && <span>😊×{stats.feedbackCounts.good}</span>}
                {stats.feedbackCounts.ok > 0 && <span>😐×{stats.feedbackCounts.ok}</span>}
                {stats.feedbackCounts.hard > 0 && <span>😓×{stats.feedbackCounts.hard}</span>}
              </div>
              <div style={{ fontSize: 9, color: 'var(--t3)', marginTop: 2 }}>{t('mirror.feedback')}</div>
            </div>
          )}
        </div>
      )}

      {/* Mood trend */}
      <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--border)' }}>
        <div style={{ fontSize: 10, color: 'var(--t3)', marginBottom: 6 }}>{t('mirror.mood')}</div>
        {hasMoodData ? (
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}>
            {moodDays.map((d, i) => (
              <div key={i} style={{ textAlign: 'center', flex: 1 }}>
                <div style={{
                  width: 32, height: 32, borderRadius: '50%',
                  background: 'var(--surface)', border: '1px solid var(--border)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  margin: '0 auto',
                  opacity: d.isToday ? 1 : 0.8,
                }}>
                  {d.emoji ? (
                    <span style={{ fontSize: 16 }}>{d.emoji}</span>
                  ) : (
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--border)', display: 'block' }} />
                  )}
                </div>
                <div style={{
                  fontSize: 9, fontFamily: 'var(--mono)', marginTop: 3,
                  color: d.isToday ? 'var(--signal)' : 'var(--t3)',
                  fontWeight: d.isToday ? 700 : 400,
                }}>{d.label}</div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ fontSize: 11, color: 'var(--t3)', fontStyle: 'italic' }}>
            {t('mirror.noMoodData')}
          </div>
        )}
      </div>

      <div style={{ fontSize: 12, color: 'var(--t2)', marginTop: 10, lineHeight: 1.5, fontStyle: 'italic' }}>
        {t('dashboard.weekBlocks', { count: stats.blocksDone })}
      </div>
    </Card>
  );
}
