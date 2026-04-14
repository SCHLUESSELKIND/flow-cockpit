import { useT } from '../../core/i18n';

export default function QuickActions({ onAction }) {
  const { t } = useT();

  const actions = [
    { id: 'unfreeze', label: `🧊 ${t('coach.quickActions.unfreeze')}`, color: 'var(--blue)' },
    { id: 'quickfire', label: `⚡ ${t('coach.quickActions.quickfire')}`, color: 'var(--signal)' },
    { id: 'prioritize', label: `🎯 ${t('coach.quickActions.prioritize')}`, color: 'var(--teal)' },
    { id: 'blocked', label: `🚧 ${t('coach.quickActions.blocked')}`, color: 'var(--red)' },
    { id: 'mood', label: `💜 ${t('coach.quickActions.mood')}`, color: 'var(--purple)' },
    { id: 'penguin', label: `🐧 ${t('coach.quickActions.penguin')}`, color: 'var(--blue)' },
    { id: 'eisenhower', label: `🎯 ${t('coach.quickActions.eisenhower')}`, color: 'var(--teal)' },
    { id: 'plagegeist', label: `👻 ${t('coach.quickActions.plagegeist')}`, color: 'var(--purple)' },
    { id: 'more', label: `🔄 ${t('coach.quickActions.more')}`, color: 'var(--t3)' },
  ];

  return (
    <div style={{ display: 'flex', gap: 6, padding: '4px 12px', overflowX: 'auto' }}>
      {actions.map(a => (
        <button key={a.id} onClick={() => onAction(a.id)} style={{
          padding: '6px 12px', borderRadius: 16, border: 'none', cursor: 'pointer',
          background: `color-mix(in srgb, ${a.color} 8%, transparent)`, color: a.color,
          fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0,
        }}>
          {a.label}
        </button>
      ))}
    </div>
  );
}
