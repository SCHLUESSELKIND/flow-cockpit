import Card from '../../design/Card';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../core/i18n';

export default function NowBlock({ block, todayBlocks }) {
  const { t } = useT();
  const navigate = useNavigate();
  const nextPending = todayBlocks?.find(b => b.status === 'pending');

  if (block) {
    return (
      <Card accent="var(--signal)" onClick={() => navigate('/blocks')} style={{ cursor: 'pointer' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--signal)', letterSpacing: '0.1em' }}>{t('dashboard.activeBlock')}</div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--t1)', marginTop: 2 }}>{block.title}</div>
          </div>
          <div style={{ fontSize: 24 }}>▶️</div>
        </div>
      </Card>
    );
  }

  if (nextPending) {
    return (
      <Card onClick={() => navigate('/blocks')} style={{ cursor: 'pointer' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em' }}>{t('dashboard.nextBlock')}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 2 }}>{nextPending.title}</div>
          </div>
          <div style={{ fontSize: 12, color: 'var(--signal)', fontWeight: 600 }}>{t('dashboard.startBlock')}</div>
        </div>
      </Card>
    );
  }

  return (
    <Card onClick={() => navigate('/blocks')} style={{ cursor: 'pointer' }}>
      <div style={{ textAlign: 'center', padding: '8px 0' }}>
        <div style={{ fontSize: 24, marginBottom: 4 }}>📋</div>
        <div style={{ fontSize: 13, color: 'var(--t2)' }}>{t('dashboard.noBlocksTap')}</div>
      </div>
    </Card>
  );
}
