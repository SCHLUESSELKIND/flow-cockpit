import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../core/hooks';
import { useT } from '../../core/i18n';
import Button from '../../design/Button';
import PWAInstallGuide from './PWAInstallGuide';

export default function OnboardingWelcome() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { t } = useT();
  const [showPWAGuide, setShowPWAGuide] = useState(false);

  const handleStart = () => {
    setShowPWAGuide(true);
  };

  const handlePWADone = () => {
    navigate('/assessment');
  };

  if (showPWAGuide) {
    return (
      <PWAInstallGuide
        onComplete={handlePWADone}
        onSkip={handlePWADone}
      />
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center' }}>
      <div style={{ fontSize: 64, marginBottom: 16 }}>🏎️</div>
      <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8 }}>ADHScockpit</div>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.03em', marginBottom: 8 }}>
        {t('onboarding.welcome')}
      </h1>
      <p style={{ fontSize: 14, color: 'var(--t2)', lineHeight: 1.6, maxWidth: 320, marginBottom: 32 }}>
        {t('onboarding.assessmentIntro')}
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 320 }}>
        <Button onClick={handleStart} style={{ width: '100%' }}>
          {t('types.continue')}
        </Button>
      </div>

      <div style={{ marginTop: 24, background: 'var(--surface)', borderRadius: 12, padding: '12px 16px', border: '1px solid var(--border)', maxWidth: 320 }}>
        <div style={{ fontSize: 11, color: 'var(--t2)', lineHeight: 1.5 }}>
          🔒 {t('onboarding.privacyNote')}
        </div>
      </div>

      <button
        onClick={signOut}
        style={{
          marginTop: 24, background: 'none', border: 'none', cursor: 'pointer',
          fontSize: 12, color: 'var(--t3)', textDecoration: 'underline', padding: 0,
        }}
      >
        {t('settings.logout')}
      </button>
    </div>
  );
}
