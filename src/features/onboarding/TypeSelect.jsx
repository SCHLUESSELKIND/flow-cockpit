import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../core/i18n';
import { useProfile } from '../../core/hooks';
import { getTypeConfig } from '../../utils/typeConfig';
import Button from '../../design/Button';

const TYPES = ['ADHD-I', 'ADHD-HI', 'ADHD-C'];

export default function TypeSelect() {
  const navigate = useNavigate();
  const { t } = useT();
  const { saveProfile } = useProfile();
  const [selected, setSelected] = useState(null);

  const handleContinue = async () => {
    const type = selected;
    const config = getTypeConfig(type);

    await saveProfile({
      type,
      severity: 'moderate',
      diagnosisSource: 'self-report',
      strengths: [],
      config: {},
    });

    navigate('/type-result');
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', padding: 24, maxWidth: 430, margin: '0 auto' }}>
      <button onClick={() => navigate('/onboarding')} style={{ background: 'none', border: 'none', color: 'var(--t3)', fontSize: 13, cursor: 'pointer', marginBottom: 16 }}>
        ← {t('common.back')}
      </button>

      <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.03em', marginBottom: 8 }}>
        {t('types.selectTitle')}
      </h1>
      <p style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 24 }}>
        {t('types.selectDesc')}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
        {TYPES.map(type => {
          const config = getTypeConfig(type);
          const isSelected = selected === type;
          const typeKey = type === 'ADHD-I' ? 'adhdI' : type === 'ADHD-HI' ? 'adhdHI' : 'adhdC';

          return (
            <button
              key={type}
              onClick={() => setSelected(type)}
              style={{
                display: 'flex', alignItems: 'center', gap: 14,
                padding: '16px 18px', borderRadius: 12, cursor: 'pointer',
                background: isSelected ? config.color + '12' : 'var(--surface)',
                border: `2px solid ${isSelected ? config.color : 'var(--border)'}`,
                textAlign: 'left', transition: 'border-color 0.15s, background 0.15s',
              }}
            >
              <div style={{
                width: 44, height: 44, borderRadius: 10, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 24,
                background: config.color + '15',
              }}>
                {config.emoji}
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 2 }}>
                  {t(config.label)}
                </div>
                <div style={{ fontSize: 11, color: 'var(--t3)', lineHeight: 1.4 }}>
                  {t(`types.${typeKey}.desc`)}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selected && (
        <Button onClick={handleContinue} style={{ width: '100%' }}>
          {t('types.continue')}
        </Button>
      )}
    </div>
  );
}
