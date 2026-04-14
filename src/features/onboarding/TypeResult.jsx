import { useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useT } from '../../core/i18n';
import { useStore } from '../../core/store';
import { getTypeConfig } from '../../utils/typeConfig';
import Button from '../../design/Button';
import Card from '../../design/Card';

const glowKeyframes = `
@keyframes typeRevealGlow {
  0% { transform: scale(0.6); opacity: 0; }
  50% { transform: scale(1.1); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes typeRevealText {
  0% { opacity: 0; transform: translateY(12px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes typeRevealCards {
  0% { opacity: 0; transform: translateY(20px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes glowPulse {
  0%, 100% { box-shadow: 0 0 40px var(--glow-color), 0 0 80px var(--glow-color-dim); }
  50% { box-shadow: 0 0 60px var(--glow-color), 0 0 120px var(--glow-color-dim); }
}
`;

export default function TypeResult() {
  const navigate = useNavigate();
  const { t } = useT();
  const profile = useStore(s => s.profile);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setRevealed(true), 100);
    return () => clearTimeout(timer);
  }, []);

  if (!profile) return null;

  const config = getTypeConfig(profile.type);
  const strengths = profile.strengths || [];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', padding: 0, maxWidth: 430, margin: '0 auto' }}>
      <style>{glowKeyframes}</style>

      {/* Hero Reveal */}
      <div style={{
        textAlign: 'center',
        padding: '48px 24px 32px',
        background: `radial-gradient(ellipse at 50% 0%, ${config.color}15 0%, transparent 70%)`,
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Glow ring */}
        <div style={{
          width: 120, height: 120,
          borderRadius: '50%',
          margin: '0 auto 20px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `radial-gradient(circle, ${config.color}18 0%, transparent 70%)`,
          border: `2px solid ${config.color}40`,
          animation: revealed ? 'typeRevealGlow 0.6s ease-out forwards, glowPulse 3s ease-in-out 0.6s infinite' : 'none',
          opacity: revealed ? 1 : 0,
          '--glow-color': config.color + '30',
          '--glow-color-dim': config.color + '10',
        }}>
          <span style={{ fontSize: 56 }}>{config.emoji}</span>
        </div>

        <div style={{
          animation: revealed ? 'typeRevealText 0.5s ease-out 0.3s both' : 'none',
        }}>
          <div style={{
            fontSize: 10, fontWeight: 800, color: 'var(--t3)',
            letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 6,
            fontFamily: 'var(--mono)',
          }}>
            {t('onboarding.yourMotorType')}
          </div>
          <h1 style={{
            fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em',
            background: `linear-gradient(135deg, ${config.color}, ${config.color}cc)`,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            {t(config.label)}
          </h1>
        </div>
      </div>

      <div style={{
        padding: '0 24px 24px',
        animation: revealed ? 'typeRevealCards 0.5s ease-out 0.5s both' : 'none',
      }}>
        {/* Strengths — VAST reframing */}
        {strengths.length > 0 && (
          <Card accent={config.color}>
            <div style={{
              fontSize: 13, fontWeight: 700, color: config.color, marginBottom: 10,
              display: 'flex', alignItems: 'center', gap: 6,
            }}>
              <span style={{
                width: 24, height: 24, borderRadius: '50%',
                background: config.color + '18',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12,
              }}>⚡</span>
              {t('onboarding.superpowers')}
            </div>
            {strengths.map((s, i) => (
              <div key={i} style={{
                fontSize: 13, color: 'var(--t1)', lineHeight: 1.6,
                paddingLeft: 14, borderLeft: `3px solid ${config.color}50`,
                marginBottom: 8, marginLeft: 4,
              }}>
                {s}
              </div>
            ))}
          </Card>
        )}

        {/* Cockpit Settings */}
        <Card accent={config.color}>
          <div style={{
            fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 10,
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <span style={{
              width: 24, height: 24, borderRadius: '50%',
              background: config.color + '18',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 12,
            }}>🏎️</span>
            {t('onboarding.cockpitMeaning')}
          </div>
          <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.6, marginBottom: 14 }}>
            {t(config.cockpitLabel).replace('{mode}', 'Flow')}
          </div>
          <div style={{
            display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8,
          }}>
            <div style={{
              background: config.color + '0A', borderRadius: 10, padding: '10px 8px',
              textAlign: 'center', border: `1px solid ${config.color}15`,
            }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: config.color, fontFamily: 'var(--mono)' }}>
                {config.blockSize.default}
              </div>
              <div style={{ fontSize: 9, color: 'var(--t3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {t('common.min')}/Block
              </div>
            </div>
            <div style={{
              background: config.color + '0A', borderRadius: 10, padding: '10px 8px',
              textAlign: 'center', border: `1px solid ${config.color}15`,
            }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: config.color, fontFamily: 'var(--mono)' }}>
                {config.windDownLead}
              </div>
              <div style={{ fontSize: 9, color: 'var(--t3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {t('onboarding.windDownLabel')}
              </div>
            </div>
            <div style={{
              background: config.color + '0A', borderRadius: 10, padding: '10px 8px',
              textAlign: 'center', border: `1px solid ${config.color}15`,
            }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: config.color }}>
                {config.coachTone === 'warm_activating' ? '🌊' : config.coachTone === 'direct_braking' ? '🔥' : '🔄'}
              </div>
              <div style={{ fontSize: 9, color: 'var(--t3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {t('coach.coachTitle')}
              </div>
            </div>
          </div>
        </Card>

        {/* Severity badge */}
        {profile.severity && (
          <Card>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <div style={{
                padding: '3px 10px', borderRadius: 6, fontSize: 10, fontWeight: 700,
                background: profile.severity === 'severe' ? 'color-mix(in srgb, var(--red) 10%, transparent)' : profile.severity === 'moderate' ? 'color-mix(in srgb, var(--signal) 10%, transparent)' : 'color-mix(in srgb, var(--green) 10%, transparent)',
                color: profile.severity === 'severe' ? 'var(--red)' : profile.severity === 'moderate' ? 'var(--signal)' : 'var(--green)',
              }}>
                {profile.severity === 'severe' ? t('onboarding.severeLabel') : profile.severity === 'moderate' ? t('onboarding.moderateLabel') : t('onboarding.mildLabel')}
              </div>
              <span style={{ fontSize: 11, color: 'var(--t3)' }}>
                {t('onboarding.sourceLabel')} {profile.diagnosisSource === 'pdf' ? t('onboarding.doctorDiagnosis') : t('onboarding.selfAssessment')}
              </span>
            </div>
          </Card>
        )}

        <Card style={{ background: 'var(--deep)', borderColor: 'var(--border)' }}>
          <div style={{ fontSize: 11, color: 'var(--t2)', lineHeight: 1.5 }}>
            ⚠️ {t('onboarding.disclaimer')}
          </div>
        </Card>

        <Button onClick={() => navigate('/')} style={{ width: '100%', marginTop: 16 }}>
          {t('onboarding.startCockpit')} →
        </Button>
      </div>
    </div>
  );
}
