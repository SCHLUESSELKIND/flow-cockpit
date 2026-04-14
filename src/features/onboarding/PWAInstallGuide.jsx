import { useState, useEffect, useCallback } from 'react';
import { useT } from '../../core/i18n';
import Button from '../../design/Button';
import Card from '../../design/Card';

function detectPlatform() {
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua) && !window.MSStream) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

/* ── Share icon for iOS ── */
function ShareIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--signal)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8" />
      <polyline points="16 6 12 2 8 6" />
      <line x1="12" y1="2" x2="12" y2="15" />
    </svg>
  );
}

/* ── Menu dots icon for Android ── */
function MenuDotsIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="var(--signal)">
      <circle cx="12" cy="5" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="19" r="2" />
    </svg>
  );
}

/* ── Checkmark icon ── */
function CheckIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="22" fill="var(--green)" opacity="0.15" />
      <circle cx="24" cy="24" r="18" fill="var(--green)" opacity="0.25" />
      <path d="M15 24l6 6 12-12" stroke="var(--green)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ── Step component ── */
function Step({ number, icon, text }) {
  return (
    <Card style={{
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '16px 18px',
      marginBottom: 12,
      background: 'var(--deep)',
      border: '1px solid var(--border)',
    }}>
      <div style={{
        minWidth: 36,
        height: 36,
        borderRadius: '50%',
        background: 'var(--signal)',
        color: 'var(--void)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: 16,
        flexShrink: 0,
      }}>
        {number}
      </div>
      {icon && (
        <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center' }}>
          {icon}
        </div>
      )}
      <div style={{
        fontSize: 15,
        fontWeight: 600,
        color: 'var(--t1)',
        lineHeight: 1.4,
      }}>
        {text}
      </div>
    </Card>
  );
}

export default function PWAInstallGuide({ onComplete, onSkip }) {
  const { t } = useT();
  const [platform] = useState(detectPlatform);
  const [installed] = useState(isStandalone);
  const [deferredPrompt, setDeferredPrompt] = useState(null);

  /* Capture beforeinstallprompt for Android / Desktop */
  useEffect(() => {
    function handler(e) {
      e.preventDefault();
      setDeferredPrompt(e);
    }
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleNativeInstall = useCallback(async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    if (outcome === 'accepted' && onComplete) onComplete();
  }, [deferredPrompt, onComplete]);

  /* ── Already installed ── */
  if (installed) {
    return (
      <div style={styles.container}>
        <div style={styles.content}>
          <div style={{ marginBottom: 20 }}>
            <CheckIcon />
          </div>
          <h1 style={styles.title}>{t('pwa.alreadyInstalled')}</h1>
          <p style={styles.subtitle}>{t('pwa.alreadyInstalledSub')}</p>
          <div style={{ marginTop: 32, width: '100%', maxWidth: 320 }}>
            <Button onClick={onComplete} style={{ width: '100%' }}>
              {t('pwa.continue')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* ── iOS Safari ── */
  if (platform === 'ios') {
    return (
      <div style={styles.container}>
        <div style={styles.content}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📲</div>
          <h1 style={styles.title}>{t('pwa.installTitle')}</h1>
          <p style={styles.subtitle}>{t('pwa.installSubtitle')}</p>

          <div style={styles.stepsContainer}>
            <Step number={1} icon={<ShareIcon />} text={t('pwa.iosStep1')} t={t} />
            <Step number={2} text={t('pwa.iosStep2')} t={t} />
            <Step number={3} text={t('pwa.iosStep3')} t={t} />
          </div>

          <div style={styles.buttonGroup}>
            <Button onClick={onComplete} style={{ width: '100%' }}>
              {t('pwa.continue')}
            </Button>
            <Button variant="ghost" onClick={onSkip} style={{ width: '100%' }}>
              {t('pwa.skip')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Android Chrome ── */
  if (platform === 'android') {
    return (
      <div style={styles.container}>
        <div style={styles.content}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📲</div>
          <h1 style={styles.title}>{t('pwa.installTitle')}</h1>
          <p style={styles.subtitle}>{t('pwa.installSubtitle')}</p>

          {deferredPrompt ? (
            <div style={{ ...styles.stepsContainer, alignItems: 'center' }}>
              <Button onClick={handleNativeInstall} style={{ width: '100%', maxWidth: 320, marginBottom: 12 }}>
                {t('pwa.androidInstallBtn')}
              </Button>
              <p style={{ fontSize: 12, color: 'var(--t3)', textAlign: 'center' }}>
                {t('pwa.androidStep2')}
              </p>
            </div>
          ) : (
            <div style={styles.stepsContainer}>
              <Step number={1} icon={<MenuDotsIcon />} text={t('pwa.androidStep1')} t={t} />
              <Step number={2} text={t('pwa.androidStep2')} t={t} />
              <Step number={3} text={t('pwa.androidStep3')} t={t} />
            </div>
          )}

          <div style={styles.buttonGroup}>
            <Button onClick={onComplete} style={{ width: '100%' }}>
              {t('pwa.continue')}
            </Button>
            <Button variant="ghost" onClick={onSkip} style={{ width: '100%' }}>
              {t('pwa.skip')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Desktop ── */
  return (
    <div style={styles.container}>
      <div style={styles.content}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>💻</div>
        <h1 style={styles.title}>{t('pwa.installTitle')}</h1>
        <p style={styles.subtitle}>{t('pwa.desktopMessage')}</p>

        {deferredPrompt && (
          <div style={{ marginTop: 16, width: '100%', maxWidth: 320 }}>
            <Button onClick={handleNativeInstall} style={{ width: '100%' }}>
              {t('pwa.androidInstallBtn')}
            </Button>
          </div>
        )}

        <div style={styles.buttonGroup}>
          <Button onClick={onComplete} style={{ width: '100%' }}>
            {t('pwa.continue')}
          </Button>
          <Button variant="ghost" onClick={onSkip} style={{ width: '100%' }}>
            {t('pwa.skip')}
          </Button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    background: 'var(--void)',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    textAlign: 'center',
    width: '100%',
    maxWidth: 400,
  },
  title: {
    fontSize: 22,
    fontWeight: 800,
    color: 'var(--t1)',
    letterSpacing: '-0.03em',
    marginBottom: 8,
    marginTop: 0,
  },
  subtitle: {
    fontSize: 14,
    color: 'var(--t2)',
    lineHeight: 1.6,
    maxWidth: 320,
    marginBottom: 28,
    marginTop: 0,
  },
  stepsContainer: {
    width: '100%',
    maxWidth: 360,
    marginBottom: 28,
    textAlign: 'left',
  },
  buttonGroup: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    width: '100%',
    maxWidth: 320,
  },
};
