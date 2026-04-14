import Card from '../../design/Card';
import { useT } from '../../core/i18n';

export default function ScoreRing({ score, large }) {
  const { t } = useT();
  const size = large ? 160 : 80;
  const strokeWidth = large ? 8 : 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);

  const color = score >= 70 ? 'var(--green)' : score >= 40 ? 'var(--signal)' : 'var(--red)';

  return (
    <Card style={large ? { display: 'flex', justifyContent: 'center', padding: 24 } : undefined}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ position: 'relative', width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--border)" strokeWidth={strokeWidth} />
            <circle
              cx={size / 2} cy={size / 2} r={radius} fill="none"
              stroke={color} strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              strokeLinecap="round"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              style={{ transition: 'stroke-dashoffset 0.5s ease' }}
            />
          </svg>
          <div style={{
            position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center',
          }}>
            <span style={{ fontSize: large ? 32 : 18, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)' }}>
              {score}
            </span>
            {large && <span style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.score')}</span>}
          </div>
        </div>
        {!large && <div style={{ fontSize: 9, color: 'var(--t3)', marginTop: 4, textAlign: 'center' }}>{t('dashboard.score')}</div>}
      </div>
    </Card>
  );
}
