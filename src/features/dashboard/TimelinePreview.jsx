import Card from '../../design/Card';
import { useT } from '../../core/i18n';

export default function TimelinePreview({ blocks = [] }) {
  const { t } = useT();
  const next3 = blocks.filter(b => b.status === 'pending').slice(0, 3);

  if (next3.length === 0) return null;

  return (
    <Card>
      <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', marginBottom: 8 }}>{t('dashboard.nextBlocks')}</div>
      {next3.map((b, i) => (
        <div key={b.id || i} style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0',
          borderBottom: i < next3.length - 1 ? '1px solid var(--border)' : 'none',
        }}>
          <span style={{ fontSize: 11, color: 'var(--t3)', fontFamily: 'var(--mono)', width: 40 }}>{b.estimated_min || 25}m</span>
          <span style={{ fontSize: 12, color: 'var(--t1)' }}>{b.title}</span>
        </div>
      ))}
    </Card>
  );
}
