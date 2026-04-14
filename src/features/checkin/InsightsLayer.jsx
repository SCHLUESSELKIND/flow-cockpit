import { useMemo } from 'react';
import { useDB } from '../../core/hooks';
import { useT } from '../../core/i18n';
import Card from '../../design/Card';

/**
 * Passive Insights Layer — analyzes last 30 days of check-in + block data
 * to surface patterns like "Schlaf >7h → 2x mehr Blöcke erledigt"
 *
 * No Claude call needed — pure local data analysis.
 */
export default function InsightsLayer() {
  const { t } = useT();
  const { items: checkIns } = useDB('check_ins');
  const { items: blocks } = useDB('blocks');

  const insights = useMemo(() => {
    if (checkIns.length < 7) return []; // Need at least 7 days of data

    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const cutoff = thirtyDaysAgo.toISOString().slice(0, 10);

    const recentCheckins = checkIns.filter(c => c.date >= cutoff);
    if (recentCheckins.length < 5) return [];

    const results = [];

    // Build a day-map: date → { checkin, blocksDone }
    const dayMap = {};
    recentCheckins.forEach(c => {
      dayMap[c.date] = { ...c, blocksDone: 0, blocksTotal: 0 };
    });
    blocks.forEach(b => {
      if (dayMap[b.date]) {
        dayMap[b.date].blocksTotal++;
        if (b.status === 'done') dayMap[b.date].blocksDone++;
      }
    });

    const days = Object.values(dayMap).filter(d => d.blocksTotal > 0);
    if (days.length < 5) return [];

    // ── Insight 1: Sleep Duration → Blocks Done ──
    const goodSleepDays = days.filter(d => d.sleep_hours >= 7);
    const badSleepDays = days.filter(d => d.sleep_hours && d.sleep_hours < 7);
    if (goodSleepDays.length >= 3 && badSleepDays.length >= 3) {
      const avgGood = goodSleepDays.reduce((s, d) => s + d.blocksDone, 0) / goodSleepDays.length;
      const avgBad = badSleepDays.reduce((s, d) => s + d.blocksDone, 0) / badSleepDays.length;
      const ratio = avgBad > 0 ? (avgGood / avgBad) : 0;
      if (ratio >= 1.5) {
        results.push({
          id: 'sleep_blocks',
          emoji: '😴',
          text: t('insights.sleepBlocks') || `Schlaf ≥7h → ${ratio.toFixed(1)}x mehr Blöcke erledigt`,
          color: 'var(--blue)',
          impact: 'positive',
        });
      }
    }

    // ── Insight 2: High Energy → Completion Rate ──
    const highEnergyDays = days.filter(d => d.energy >= 4);
    const lowEnergyDays = days.filter(d => d.energy && d.energy <= 2);
    if (highEnergyDays.length >= 3 && lowEnergyDays.length >= 2) {
      const rateHigh = highEnergyDays.reduce((s, d) => s + (d.blocksTotal > 0 ? d.blocksDone / d.blocksTotal : 0), 0) / highEnergyDays.length;
      const rateLow = lowEnergyDays.reduce((s, d) => s + (d.blocksTotal > 0 ? d.blocksDone / d.blocksTotal : 0), 0) / lowEnergyDays.length;
      if (rateHigh > rateLow + 0.2) {
        results.push({
          id: 'energy_completion',
          emoji: '⚡',
          text: t('insights.energyCompletion') || `Energie 4-5 → ${Math.round(rateHigh * 100)}% Completion vs. ${Math.round(rateLow * 100)}% bei niedriger Energie`,
          color: 'var(--signal)',
          impact: 'positive',
        });
      }
    }

    // ── Insight 3: Movement → Mood ──
    const movedDays = days.filter(d => d.moved);
    const notMovedDays = days.filter(d => d.moved === false);
    if (movedDays.length >= 3 && notMovedDays.length >= 3) {
      const avgEnergyMoved = movedDays.reduce((s, d) => s + (d.energy || 3), 0) / movedDays.length;
      const avgEnergyNot = notMovedDays.reduce((s, d) => s + (d.energy || 3), 0) / notMovedDays.length;
      if (avgEnergyMoved > avgEnergyNot + 0.5) {
        results.push({
          id: 'movement_energy',
          emoji: '🏃',
          text: t('insights.movementEnergy') || `Bewegung → +${(avgEnergyMoved - avgEnergyNot).toFixed(1)} Energie im Durchschnitt`,
          color: 'var(--green)',
          impact: 'positive',
        });
      }
    }

    // ── Insight 4: Streak pattern ──
    const totalDays = recentCheckins.length;
    if (totalDays >= 14) {
      const checkinRate = Math.round((totalDays / 30) * 100);
      if (checkinRate >= 80) {
        results.push({
          id: 'consistency',
          emoji: '🔥',
          text: t('insights.consistency') || `${checkinRate}% Check-in-Rate in 30 Tagen — starke Konstanz!`,
          color: 'var(--signal)',
          impact: 'positive',
        });
      } else if (checkinRate <= 40) {
        results.push({
          id: 'inconsistency',
          emoji: '📉',
          text: t('insights.inconsistency') || `${checkinRate}% Check-in-Rate — unregelmässig. Kleine Gewohnheit, grosser Effekt.`,
          color: 'var(--t3)',
          impact: 'neutral',
        });
      }
    }

    // ── Insight 5: Best time of day (if block timestamps available) ──
    const morningBlocks = blocks.filter(b => {
      if (!b.started_at || b.status !== 'done') return false;
      const h = new Date(b.started_at).getHours();
      return h >= 6 && h < 12;
    });
    const afternoonBlocks = blocks.filter(b => {
      if (!b.started_at || b.status !== 'done') return false;
      const h = new Date(b.started_at).getHours();
      return h >= 12 && h < 18;
    });
    if (morningBlocks.length >= 5 && afternoonBlocks.length >= 5) {
      if (morningBlocks.length > afternoonBlocks.length * 1.5) {
        results.push({
          id: 'morning_person',
          emoji: '🌅',
          text: t('insights.morningPerson') || `${Math.round(morningBlocks.length / (morningBlocks.length + afternoonBlocks.length) * 100)}% deiner erledigten Blöcke sind vormittags — Deep Work morgens planen!`,
          color: 'var(--blue)',
          impact: 'actionable',
        });
      }
    }

    return results.slice(0, 3); // Max 3 insights shown
  }, [checkIns, blocks, t]);

  if (insights.length === 0) return null;

  return (
    <Card style={{ marginBottom: 10 }}>
      <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', marginBottom: 8 }}>
        {t('insights.title') || 'INSIGHTS'}
      </div>
      {insights.map(ins => (
        <div key={ins.id} style={{
          display: 'flex', alignItems: 'flex-start', gap: 8,
          padding: '6px 0',
          borderBottom: '1px solid var(--border)',
        }}>
          <span style={{ fontSize: 16, flexShrink: 0 }}>{ins.emoji}</span>
          <div style={{ fontSize: 12, color: ins.color, lineHeight: 1.4, fontWeight: 500 }}>
            {ins.text}
          </div>
        </div>
      ))}
    </Card>
  );
}
