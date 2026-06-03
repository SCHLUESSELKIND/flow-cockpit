import Card from '../../design/Card';
import Pill from '../../design/Pill';
import { useT } from '../../core/i18n';
import { useDB } from '../../core/hooks';

const PRIORITY_STYLE = {
  high: { emoji: '🔴', color: 'var(--red)' },
  medium: { emoji: '🟡', color: 'var(--signal)' },
  low: { emoji: '⚪', color: 'var(--t2)' },
};

export default function BlockCard({ block, onStart, onComplete, onEdit }) {
  const { t } = useT();
  const { items: projects } = useDB('pgs_projects');
  const project = block.project_id ? projects.find(p => p.id === block.project_id) : null;
  const priorityLabels = { high: t('blocks.urgent'), medium: t('blocks.important'), low: t('blocks.niceToHave') };
  const style = PRIORITY_STYLE[block.priority] || PRIORITY_STYLE.medium;
  const priority = { ...style, label: priorityLabels[block.priority] || priorityLabels.medium };
  const isDone = block.status === 'done';
  const isActive = block.status === 'active';
  const isSkipped = block.status === 'skipped';
  const isPending = block.status === 'pending';

  return (
    <Card
      accent={isActive ? 'var(--signal)' : isDone ? 'var(--green)' : undefined}
      onClick={!isDone && !isSkipped ? onStart : undefined}
      style={{
        opacity: isSkipped ? 0.4 : isDone ? 0.7 : 1,
        borderLeft: project?.color ? `4px solid ${project.color}` : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <span style={{ fontSize: 12 }}>
              {isDone ? '✅' : isActive ? '▶️' : isSkipped ? '⏭️' : '⬜'}
            </span>
            <span style={{
              fontSize: 14, fontWeight: 700, color: 'var(--t1)',
              textDecoration: isDone ? 'line-through' : 'none',
            }}>
              {block.title}
            </span>
          </div>
          {/* Intention hint */}
          {block.intention && isPending && (
            <div style={{ fontSize: 10, color: 'var(--teal)', marginBottom: 4, fontStyle: 'italic' }}>
              {block.intention}
            </div>
          )}
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
            <Pill color={priority.color}>{priority.emoji} {priority.label}</Pill>
            <Pill color="var(--t3)">{block.estimated_min || 25} {t('common.min')}</Pill>
            {project && <Pill color={project.color || 'var(--t3)'}>{project.icon} {project.name}</Pill>}
            {block.feedback && <Pill color="var(--t3)">{block.feedback === 'good' ? '😊' : block.feedback === 'ok' ? '😐' : '😓'}</Pill>}
          </div>
          {block.subtasks && block.subtasks.length > 0 && (
            <div style={{ marginTop: 6, fontSize: 11, color: 'var(--t3)' }}>
              {block.subtasks.filter(s => s.done).length}/{block.subtasks.length} {t('blocks.subtasks')}
            </div>
          )}
          {block.good_enough && block.good_enough.length > 0 && (
            <div style={{ marginTop: 4, fontSize: 10, color: 'var(--teal)' }}>
              ☑ {block.good_enough.filter(g => g.done).length}/{block.good_enough.length} {t('blocks.goodEnough')}
            </div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          {isPending && onEdit && (
            <button onClick={(e) => { e.stopPropagation(); onEdit(); }} aria-label={t('blocks.editBlock')} style={{
              padding: '6px 8px', borderRadius: 6, border: 'none', cursor: 'pointer',
              background: 'var(--surface)', color: 'var(--t3)', fontSize: 11,
            }}>
              ✏️
            </button>
          )}
          {isActive && (
            <button onClick={(e) => { e.stopPropagation(); onComplete(); }} style={{
              padding: '6px 12px', borderRadius: 6, border: 'none', cursor: 'pointer',
              background: 'var(--green)', color: 'var(--void)', fontSize: 11, fontWeight: 700,
            }}>
              {t('blocks.done')}
            </button>
          )}
        </div>
      </div>
    </Card>
  );
}
