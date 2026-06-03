import { useState } from 'react';
import { useDB } from '../../core/hooks';
import { useT } from '../../core/i18n';
import DumpCard from './DumpCard';

// The read/manage side of Brain Dump: dumps were write-only before (no UI to view,
// recategorise or delete them). This page lists them with move + delete (encrypted).
const COLUMNS = [
  { id: 'inbox',  emoji: '📥', key: 'brainDump.colInbox' },
  { id: 'doing',  emoji: '⚡', key: 'brainDump.colDoing' },
  { id: 'parked', emoji: '🅿️', key: 'brainDump.colParked' },
  { id: 'done',   emoji: '✓',  key: 'brainDump.colDone' },
];

export default function BrainDumpsPage() {
  const { t } = useT();
  const { items: dumps, update, remove, loading } = useDB('brain_dumps');
  const [filter, setFilter] = useState('all');

  const columns = COLUMNS.map(c => ({ ...c, label: t(c.key) || c.id }));
  const sorted = [...dumps].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  const shown = filter === 'all' ? sorted : sorted.filter(d => (d.kanban_column || 'inbox') === filter);

  const move = (dump, colId) => update({ ...dump, kanban_column: colId });

  return (
    <div style={{ padding: '16px 12px' }}>
      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase', fontFamily: 'var(--mono)' }}>
          {t('brainDump.label') || 'BRAIN DUMP'}
        </div>
        <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>
          {t('brainDump.dumpsTitle') || 'Deine Dumps'}
        </h1>
      </div>

      {/* Column filter */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
        {[{ id: 'all', emoji: '∗', label: t('common.all') || 'Alle' }, ...columns].map(c => {
          const active = filter === c.id;
          const count = c.id === 'all' ? dumps.length : dumps.filter(d => (d.kanban_column || 'inbox') === c.id).length;
          return (
            <button key={c.id} onClick={() => setFilter(c.id)} style={{
              padding: '7px 12px', borderRadius: 16, cursor: 'pointer', minHeight: 36,
              border: `1px solid ${active ? 'var(--signal)' : 'var(--border)'}`,
              background: active ? 'color-mix(in srgb, var(--signal) 14%, transparent)' : 'transparent',
              color: active ? 'var(--signal)' : 'var(--t2)', fontSize: 12, fontWeight: 600,
            }}>
              {c.emoji} {c.label} {count > 0 && <span style={{ opacity: 0.6 }}>{count}</span>}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div style={{ color: 'var(--t3)', fontSize: 13, padding: 24, textAlign: 'center' }}>{t('common.loading') || 'Laden…'}</div>
      ) : shown.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 16px', color: 'var(--t3)' }}>
          <div style={{ fontSize: 36, marginBottom: 8 }}>🧠</div>
          <div style={{ fontSize: 13, lineHeight: 1.5 }}>{t('brainDump.noDumps') || 'Noch keine Dumps. Sag deinem Cockpit, was im Kopf rast.'}</div>
        </div>
      ) : (
        shown.map(dump => (
          <DumpCard
            key={dump.id}
            dump={dump}
            columns={columns}
            onMove={move}
            onDelete={() => remove(dump.id)}
          />
        ))
      )}
    </div>
  );
}
