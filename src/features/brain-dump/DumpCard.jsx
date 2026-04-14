import { useState } from 'react';
import { useT } from '../../core/i18n';
import Card from '../../design/Card';
import Pill from '../../design/Pill';
import ImpulseGate from '../../design/ImpulseGate';
import { timeAgo } from '../../utils/formatters';

export default function DumpCard({ dump, onMove, onDelete, columns }) {
  const { t } = useT();
  const [showActions, setShowActions] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const SENTIMENT_MAP = {
    positive: { color: 'var(--teal)', label: t('brainDump.sentimentPositive') },
    neutral: { color: 'var(--t3)', label: t('brainDump.sentimentNeutral') },
    negative: { color: 'var(--red)', label: t('brainDump.sentimentNegative') },
    urgent: { color: 'var(--red)', label: t('brainDump.sentimentUrgent') },
  };

  const CATEGORY_MAP = {
    idea: { emoji: '💡', label: t('brainDump.categoryIdea') },
    task: { emoji: '✅', label: t('brainDump.categoryTask') },
    thought: { emoji: '💭', label: t('brainDump.categoryThought') },
    frustration: { emoji: '😤', label: t('brainDump.categoryFrustration') },
    question: { emoji: '❓', label: t('brainDump.categoryQuestion') },
    inspiration: { emoji: '✨', label: t('brainDump.categoryInspiration') },
  };

  const sentiment = SENTIMENT_MAP[dump.sentiment] || SENTIMENT_MAP.neutral;
  const category = CATEGORY_MAP[dump.category] || CATEGORY_MAP.thought;

  return (
    <Card style={{ marginBottom: 8 }}>
      <div role="button" tabIndex={0} onClick={() => setShowActions(!showActions)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setShowActions(!showActions); } }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <Pill color={sentiment.color}>{category.emoji} {category.label}</Pill>
            {dump.priority === 'eilt' && <Pill color="var(--red)">{t('brainDump.urgent')}</Pill>}
          </div>
          <span style={{ fontSize: 10, color: 'var(--t3)' }}>{timeAgo(dump.created_at)}</span>
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)', marginBottom: 4, lineHeight: 1.4 }}>
          {dump.summary}
        </div>
        {dump.transcript && dump.transcript !== dump.summary && (
          <div style={{ fontSize: 11, color: 'var(--t3)', lineHeight: 1.4, marginBottom: 4 }}>
            {dump.transcript.slice(0, 120)}{dump.transcript.length > 120 ? '...' : ''}
          </div>
        )}
        {dump.tasks && dump.tasks.length > 0 && (
          <div style={{ marginTop: 6 }}>
            {dump.tasks.map((task, i) => (
              <div key={i} style={{ fontSize: 11, color: 'var(--teal)', padding: '2px 0' }}>{'\u2192'} {task.title}</div>
            ))}
          </div>
        )}
      </div>

      {showActions && (
        <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
          {columns.filter(c => c.id !== (dump.kanban_column || 'inbox')).map(col => (
            <button key={col.id} onClick={() => onMove(dump, col.id)} style={{
              padding: '10px 14px', borderRadius: 12, border: 'none', cursor: 'pointer',
              background: 'var(--deep)', color: 'var(--t2)', fontSize: 11, fontWeight: 600,
              minHeight: 44,
            }}>
              {'\u2192'} {col.emoji} {col.label}
            </button>
          ))}
          <ImpulseGate onConfirm={onDelete} label={t('brainDump.delete')}>
            {(gate) => !confirmDelete ? (
              <button onClick={() => setConfirmDelete(true)} style={{
                padding: '10px 14px', borderRadius: 12, border: 'none', cursor: 'pointer',
                background: 'color-mix(in srgb, var(--red) 10%, transparent)', color: 'var(--red)', fontSize: 11, fontWeight: 600,
                minHeight: 44,
              }}>
                🗑 {t('brainDump.delete')}
              </button>
            ) : (
              <button onClick={() => { setConfirmDelete(false); gate(); }} style={{
                padding: '10px 14px', borderRadius: 12, border: 'none', cursor: 'pointer',
                background: 'var(--red)', color: 'var(--void)', fontSize: 11, fontWeight: 600,
                minHeight: 44, animation: 'pulse 1.5s ease-in-out infinite',
              }}>
                {t('common.confirm')}?
              </button>
            )}
          </ImpulseGate>
        </div>
      )}
    </Card>
  );
}
