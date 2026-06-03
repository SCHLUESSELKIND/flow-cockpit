import { useState, useEffect } from 'react';
import { dbGetAll } from '../../core/db';
import { useT } from '../../core/i18n';
import Button from '../../design/Button';
import Modal from '../../design/Modal';

const TABLES = ['profile', 'check_ins', 'blocks', 'projects', 'brain_dumps', 'coach_messages', 'mood_log', 'daily_scores', 'streaks', 'evening_reviews', 'settings', 'pgs_projects', 'pgs_microsteps', 'pgs_gate_history', 'pgs_weekly_reviews', 'pgs_claude_interactions'];

const TABLE_LABELS = {
  profile: 'Profile', check_ins: 'Check-ins', blocks: 'Blocks', projects: 'Projects (Legacy)',
  brain_dumps: 'Brain Dumps', coach_messages: 'Coach',
  pgs_projects: 'PGS Projects', pgs_microsteps: 'Microsteps', pgs_gate_history: 'Gate History',
  pgs_weekly_reviews: 'Weekly Reviews', pgs_claude_interactions: 'Claude Interactions',
  mood_log: 'Moods', daily_scores: 'Scores', streaks: 'Streaks', evening_reviews: 'Reviews',
  settings: 'Settings',
};

export default function DataExport({ onClose }) {
  const { t } = useT();
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    (async () => {
      const result = {};
      let total = 0;
      for (const table of TABLES) {
        try {
          const rows = await dbGetAll(table);
          result[table] = rows.length;
          total += rows.length;
        } catch { result[table] = 0; }
      }
      result._total = total;
      setCounts(result);
    })();
  }, []);

  const handleExport = async (format) => {
    const data = {};
    for (const table of TABLES) {
      data[table] = await dbGetAll(table);
    }

    let blob, filename;
    if (format === 'json') {
      blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      filename = `flowcockpit-export-${new Date().toISOString().split('T')[0]}.json`;
    } else {
      let csv = '';
      for (const [table, rows] of Object.entries(data)) {
        if (rows.length === 0) continue;
        csv += `\n--- ${table} ---\n`;
        const keys = Object.keys(rows[0]).filter(k => k !== '_encrypted');
        csv += keys.join(',') + '\n';
        for (const row of rows) {
          csv += keys.map(k => {
            const val = row[k];
            if (val === null || val === undefined) return '';
            const str = typeof val === 'object' ? JSON.stringify(val) : String(val);
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
              return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
          }).join(',') + '\n';
        }
      }
      blob = new Blob([csv], { type: 'text/csv' });
      filename = `flowcockpit-export-${new Date().toISOString().split('T')[0]}.csv`;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  return (
    <Modal open={true} onClose={onClose} title={t('settings.dataExport')}>
      <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 16 }}>
        {t('settings.exportDesc')}
      </div>

      {/* Data preview */}
      {counts && (
        <div style={{
          background: 'var(--deep)', borderRadius: 10, padding: '12px 16px', marginBottom: 16,
          border: '1px solid var(--border)',
        }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--t2)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {t('settings.exportPreview')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
            {TABLES.filter(t => counts[t] > 0).map(table => (
              <div key={table} style={{ fontSize: 12, color: 'var(--t1)' }}>
                <span style={{ fontFamily: 'var(--mono)', color: 'var(--signal)', fontWeight: 700 }}>{counts[table]}</span>
                {' '}<span style={{ color: 'var(--t3)' }}>{TABLE_LABELS[table]}</span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 6 }}>
            {counts._total} {t('settings.totalRecords')}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <Button onClick={() => handleExport('json')} style={{ flex: 1 }}>
          {t('settings.jsonExport')}
        </Button>
        <Button variant="secondary" onClick={() => handleExport('csv')} style={{ flex: 1 }}>
          {t('settings.csvExport')}
        </Button>
      </div>
    </Modal>
  );
}
