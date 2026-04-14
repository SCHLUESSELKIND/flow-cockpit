import { useState } from 'react';
import { useDB } from '../../core/hooks';
import { useT } from '../../core/i18n';
import { todayKey } from '../../utils/formatters';
import Button from '../../design/Button';
import Modal from '../../design/Modal';

export default function QuickfireMode({ open, onClose }) {
  const { t } = useT();
  const QUICKFIRE_TASKS = [
    t('blocks.quickfirePlaceholder.emails'),
    t('blocks.quickfirePlaceholder.invoices'),
    t('blocks.quickfirePlaceholder.messages'),
    t('blocks.quickfirePlaceholder.calendar'),
    t('blocks.quickfirePlaceholder.desktop'),
    t('blocks.quickfirePlaceholder.notes'),
  ];
  const [tasks, setTasks] = useState(['', '', '']);
  const { add } = useDB('blocks');

  const handleCreate = async () => {
    const today = todayKey();
    for (const task of tasks) {
      if (task.trim()) {
        await add({
          title: task.trim(),
          date: today,
          type: 'quickfire',
          priority: 'low',
          estimated_min: 10,
          status: 'pending',
          subtasks: [],
          created_at: new Date().toISOString(),
        });
      }
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={t('blocks.quickfireRound')}>
      <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 16, lineHeight: 1.5 }}>
        {t('blocks.quickfireDesc')}
      </div>

      {tasks.map((task, i) => (
        <div key={i} style={{ marginBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--signal)', fontFamily: 'var(--mono)' }}>{i + 1}</span>
            <input
              value={task}
              onChange={e => { const copy = [...tasks]; copy[i] = e.target.value; setTasks(copy); }}
              placeholder={QUICKFIRE_TASKS[i] || t('blocks.quickfireTask')}
              aria-label={`${t('blocks.quickfireTask')} ${i + 1}`}
              style={{ flex: 1, padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--deep)', color: 'var(--t1)', fontSize: 13, boxSizing: 'border-box' }}
            />
          </div>
        </div>
      ))}

      <Button onClick={handleCreate} style={{ width: '100%', marginTop: 12 }}>
        {t('blocks.quickfire.start')}
      </Button>
    </Modal>
  );
}
