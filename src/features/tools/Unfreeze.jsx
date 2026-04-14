import { useState, useEffect, useRef } from 'react';
import { useT } from '../../core/i18n';
import Button from '../../design/Button';

export default function Unfreeze({ open, onClose }) {
  const { t } = useT();

  const STEPS = [
    {
      title: t('tools.unfreeze.step1'),
      emoji: '🫁',
      description: t('tools.unfreeze.step1Desc'),
      duration: 30,
    },
    {
      title: t('tools.unfreeze.step2'),
      emoji: '🔍',
      description: t('tools.unfreeze.step2Desc'),
      hasInput: true,
    },
    {
      title: t('tools.unfreeze.step3'),
      emoji: '🎯',
      description: t('tools.unfreeze.step3Desc'),
      duration: 300,
    },
    {
      title: t('tools.unfreeze.step4'),
      emoji: '🤖',
      description: t('tools.unfreeze.step4Desc'),
      hasAI: true,
    },
  ];
  const [step, setStep] = useState(0);
  const [input, setInput] = useState('');
  const [timer, setTimer] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [breathingDone, setBreathingDone] = useState(false);
  const intervalRef = useRef(null);

  const current = STEPS[step];

  useEffect(() => {
    if (timerRunning && timer > 0) {
      intervalRef.current = setInterval(() => {
        setTimer(t => {
          if (t <= 1) {
            setTimerRunning(false);
            setBreathingDone(true);
            clearInterval(intervalRef.current);
            if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [timerRunning, timer]);

  const startTimer = (duration) => {
    setTimer(duration);
    setTimerRunning(true);
  };

  if (!open) return null;

  const min = Math.floor(timer / 60);
  const sec = timer % 60;

  // Breathing animation circle for step 0
  const breathCircle = step === 0 ? (
    <div style={{ width: 120, height: 120, margin: '24px auto', position: 'relative' }}>
      <svg width="120" height="120" viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="50" fill="none" stroke="var(--border)" strokeWidth="4" />
        {timerRunning && (
          <circle cx="60" cy="60" r="50" fill="none" stroke="var(--teal)" strokeWidth="4"
            strokeDasharray={314} strokeDashoffset={314 * (timer / 30)}
            strokeLinecap="round" transform="rotate(-90 60 60)"
            style={{ transition: 'stroke-dashoffset 1s linear' }}
          />
        )}
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {timerRunning ? (
          <span style={{ fontSize: 24, fontFamily: 'var(--mono)', color: 'var(--t1)' }}>{timer}s</span>
        ) : timer === 0 && step === 0 ? (
          <span style={{ fontSize: 14, color: 'var(--green)' }}>✓</span>
        ) : (
          <span style={{ fontSize: 32 }}>🫁</span>
        )}
      </div>
    </div>
  ) : null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000,
      background: 'var(--void)', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: 24,
    }}>
      {/* Step indicator */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {STEPS.map((_, i) => (
          <div key={i} style={{
            width: 8, height: 8, borderRadius: 4,
            background: i <= step ? 'var(--signal)' : 'var(--border)',
          }} />
        ))}
      </div>

      <div style={{ fontSize: 48, marginBottom: 12 }}>{current.emoji}</div>
      <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>
        {current.title}
      </h2>
      <p style={{ fontSize: 14, color: 'var(--t2)', textAlign: 'center', lineHeight: 1.6, maxWidth: 300, marginBottom: 24 }}>
        {current.description}
      </p>

      {breathCircle}

      {/* Step 0: Start breathing */}
      {step === 0 && !timerRunning && timer === 0 && (
        <Button onClick={() => startTimer(30)}>{t('tools.unfreeze.breathStart')}</Button>
      )}
      {step === 0 && breathingDone && (
        <Button onClick={() => setStep(1)} style={{ marginTop: 12 }}>{t('tools.unfreeze.nextStep')}</Button>
      )}

      {/* Step 1: Text input */}
      {step === 1 && (
        <div style={{ width: '100%', maxWidth: 320 }}>
          <input value={input} onChange={e => setInput(e.target.value)} placeholder={t('tools.unfreeze.firstStep')} autoFocus
            style={{ width: '100%', padding: '14px 16px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 14, boxSizing: 'border-box', marginBottom: 12 }}
          />
          <Button onClick={() => { setStep(2); startTimer(300); }} disabled={!input.trim()} style={{ width: '100%' }}>
            {t('tools.unfreeze.startFiveMin')}
          </Button>
        </div>
      )}

      {/* Step 2: Micro-win timer */}
      {step === 2 && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, fontFamily: 'var(--mono)', color: 'var(--t1)', fontWeight: 800, marginBottom: 8 }}>
            {String(min).padStart(2, '0')}:{String(sec).padStart(2, '0')}
          </div>
          <div style={{ fontSize: 13, color: 'var(--signal)', fontWeight: 600, marginBottom: 16 }}>
            "{input}"
          </div>
          {timer === 0 && <Button onClick={() => setStep(3)}>{t('tools.unfreeze.microWinDone')}</Button>}
        </div>
      )}

      {/* Step 3: Done */}
      {step === 3 && (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 14, color: 'var(--green)', fontWeight: 700, marginBottom: 16 }}>
            {t('tools.unfreeze.ignitionReset')}
          </div>
          <Button onClick={onClose}>{t('tools.unfreeze.backToCockpit')}</Button>
        </div>
      )}

      {/* Close button */}
      <button onClick={onClose} aria-label={t('common.close')} style={{
        position: 'absolute', top: 16, right: 16,
        background: 'none', border: 'none', color: 'var(--t3)', fontSize: 24, cursor: 'pointer',
      }}>
        ×
      </button>
    </div>
  );
}
