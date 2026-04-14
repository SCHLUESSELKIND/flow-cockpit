import { useState, useEffect, useRef, useCallback } from 'react';
import { useT } from '../../core/i18n';
import { useStore } from '../../core/store';
import { sendMessage } from '../../core/claude';
import Button from '../../design/Button';
import Modal from '../../design/Modal';
import { useCelebration } from '../../design/Celebration';
import ImpulseGate from '../../design/ImpulseGate';

export default function FocusTimer({ block, typeConfig, onComplete, onSkip, onBack }) {
  const { t } = useT();
  const profileType = useStore(s => s.profile)?.type;
  const { celebrate, celebrateVariant, CelebrationOverlay } = useCelebration(profileType);
  const duration = (block.estimated_min || typeConfig.blockSize.default) * 60;
  const [remaining, setRemaining] = useState(duration);
  const [paused, setPaused] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState(false);
  const [showSkipConfirm, setShowSkipConfirm] = useState(false);
  const [closeNote, setCloseNote] = useState('');
  const [feedback, setFeedback] = useState(null);
  const [subtasks, setSubtasks] = useState(block.subtasks || []);
  const [goodEnough, setGoodEnough] = useState(block.good_enough || []);
  const [elapsed, setElapsed] = useState(0);
  const [show80Intervention, setShow80Intervention] = useState(false);
  const [has80Fired, setHas80Fired] = useState(false);
  const [bodyDoubleMsg, setBodyDoubleMsg] = useState(null);
  const [lastCheckIn, setLastCheckIn] = useState(0);
  const intervalRef = useRef(null);

  useEffect(() => {
    if (!paused && remaining > 0) {
      intervalRef.current = setInterval(() => {
        setRemaining(r => {
          if (r <= 1) {
            clearInterval(intervalRef.current);
            if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
            return 0;
          }
          return r - 1;
        });
        setElapsed(e => e + 1);
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [paused, remaining]);

  // TEMPO: Vibrate every 30 min
  useEffect(() => {
    if (elapsed > 0 && elapsed % 1800 === 0 && navigator.vibrate) {
      navigator.vibrate([100, 50, 100]);
    }
  }, [elapsed]);

  // 80% Detector — checks both subtask progress and time progress
  useEffect(() => {
    if (has80Fired) return;

    // Subtask-based: >= 80% done
    const subtaskProgress = subtasks.length > 0
      ? subtasks.filter(s => s.done).length / subtasks.length
      : null;

    // Time-based: >= 80% elapsed
    const timeProgress = duration > 0 ? elapsed / duration : 0;

    const triggered = (subtaskProgress !== null && subtaskProgress >= 0.8 && subtaskProgress < 1)
      || (subtaskProgress === null && timeProgress >= 0.8 && timeProgress < 1);

    if (triggered) {
      setHas80Fired(true);
      setShow80Intervention(true);
      if (typeof celebrateVariant === 'function') celebrateVariant('milestone');
      else celebrate();
      if (navigator.vibrate) navigator.vibrate([100, 50, 100, 50, 100]);
    }
  }, [subtasks, elapsed, duration, has80Fired, celebrate, celebrateVariant]);

  // AI Body Double — check in every 15 minutes
  const triggerBodyDouble = useCallback(async () => {
    if (paused) return;
    try {
      const toneMap = {
        warm_activating: 'Warm, ermutigend, aktivierend. Betone den Fortschritt, nicht was fehlt.',
        direct_braking: 'Direkt, klar, kurz. Erinnere an Fokus und Zeitbox. Kein Smalltalk.',
        adaptive: 'Ausgewogen — warm aber klar. Fortschritt anerkennen, sanft zum Dranbleiben ermutigen.',
      };
      const toneInstr = toneMap[typeConfig.coachTone] || toneMap.adaptive;
      const text = await sendMessage({
        system: `Du bist ein stiller ADHS-Co-Worker. Kurzer Check-in (max 1 Satz). Kein Druck, nur Praesenz. Ton: ${toneInstr} Deutsch.`,
        messages: [{ role: 'user', content: `Ich arbeite seit ${Math.round(elapsed / 60)} Min an "${block.title}". ${subtasks.length > 0 ? `${subtasks.filter(s => s.done).length}/${subtasks.length} Subtasks erledigt.` : ''}` }],
        maxTokens: 60,
      });
      setBodyDoubleMsg(text);
      setTimeout(() => setBodyDoubleMsg(null), 8000);
    } catch { /* silent fail */ }
  }, [elapsed, block.title, subtasks, paused]);

  useEffect(() => {
    if (elapsed > 0 && elapsed - lastCheckIn >= 900 && !paused) {
      setLastCheckIn(elapsed);
      triggerBodyDouble();
    }
  }, [elapsed, lastCheckIn, paused, triggerBodyDouble]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = 1 - (remaining / duration);
  const circumference = 2 * Math.PI * 90;
  const strokeDashoffset = circumference * (1 - progress);

  // TEMPO: Color shifts green → signal → red
  const tempoColor = progress < 0.5 ? 'var(--green)' : progress < 0.8 ? 'var(--signal)' : 'var(--red)';

  // Hyperfocus check at 90 min — primarily ADHD-HI/C (impulse/regulation issue)
  const showHyperfocusWarning = elapsed >= 5400 && remaining > 0 && typeConfig.coachTone !== 'warm_activating';

  const handleDone = () => {
    setShowCloseModal(true);
  };

  const handleConfirmClose = () => {
    celebrate();
    onComplete(closeNote, subtasks, feedback);
  };

  const FEEDBACK_OPTIONS = [
    { value: 'good', emoji: '😊', label: t('blocks.feedbackGood') },
    { value: 'ok', emoji: '😐', label: t('blocks.feedbackOk') },
    { value: 'hard', emoji: '😓', label: t('blocks.feedbackHard') },
  ];

  return (
    <div style={{ padding: '16px 12px', textAlign: 'center' }}>
      <CelebrationOverlay />
      {/* TEMPO: Time bar */}
      <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
        <div style={{ height: '100%', background: tempoColor, borderRadius: 2, width: `${progress * 100}%`, transition: 'width 1s linear, background 1s' }} />
      </div>

      <button onClick={onBack} style={{ background: 'none', border: 'none', color: 'var(--t3)', fontSize: 13, cursor: 'pointer', marginBottom: 16 }}>
        {t('blocks.backToBlocks')}
      </button>

      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--t2)', marginBottom: 4 }}>{block.title}</div>

      {/* Intention reminder */}
      {block.intention && (
        <div style={{ fontSize: 10, color: 'var(--teal)', marginBottom: 8, fontStyle: 'italic' }}>
          {block.intention}
        </div>
      )}

      {/* SVG Countdown Ring */}
      <div style={{ position: 'relative', width: 200, height: 200, margin: '16px auto' }}>
        <svg width="200" height="200" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="none" stroke="var(--border)" strokeWidth="6" />
          <circle
            cx="100" cy="100" r="90" fill="none"
            stroke={tempoColor} strokeWidth="6"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            transform="rotate(-90 100 100)"
            style={{ transition: 'stroke-dashoffset 1s linear, stroke 1s' }}
          />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 48, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)', letterSpacing: '-0.03em' }}>
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)' }}>
            {remaining === 0 ? t('blocks.blockDone') : paused ? t('blocks.paused') : t('blocks.focus')}
          </div>
        </div>
      </div>

      {/* AI Body Double message */}
      {bodyDoubleMsg && (
        <div style={{
          padding: '10px 14px', borderRadius: 10, marginBottom: 12,
          background: 'color-mix(in srgb, var(--teal) 8%, transparent)',
          border: '1px solid color-mix(in srgb, var(--teal) 15%, transparent)',
          fontSize: 12, color: 'var(--teal)', textAlign: 'left',
          animation: 'fc-fade-in 0.3s ease-out',
        }}>
          {bodyDoubleMsg}
        </div>
      )}

      {/* Good Enough criteria */}
      {goodEnough.length > 0 && (
        <div style={{ textAlign: 'left', marginBottom: 12 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--teal)', marginBottom: 6 }}>{t('blocks.goodEnough')}</div>
          {goodEnough.map((ge, i) => (
            <div key={i} role="checkbox" aria-checked={ge.done} tabIndex={0} onClick={() => {
              const updated = [...goodEnough];
              updated[i] = { ...updated[i], done: !updated[i].done };
              setGoodEnough(updated);
            }} onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const updated = [...goodEnough]; updated[i] = { ...updated[i], done: !updated[i].done }; setGoodEnough(updated); }
            }} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0',
              borderBottom: '1px solid var(--border)', cursor: 'pointer',
            }}>
              <span style={{ fontSize: 14 }}>{ge.done ? '✅' : '☐'}</span>
              <span style={{ fontSize: 12, color: ge.done ? 'var(--t3)' : 'var(--t1)', textDecoration: ge.done ? 'line-through' : 'none' }}>{ge.title}</span>
            </div>
          ))}
        </div>
      )}

      {/* Subtasks */}
      {subtasks.length > 0 && (
        <div style={{ textAlign: 'left', marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--t2)', marginBottom: 8 }}>{t('blocks.subtasks')}</div>
          {subtasks.map((st, i) => (
            <div key={i} role="checkbox" aria-checked={st.done} tabIndex={0} onClick={() => {
              const updated = [...subtasks];
              updated[i] = { ...updated[i], done: !updated[i].done };
              setSubtasks(updated);
            }} onKeyDown={e => {
              if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const updated = [...subtasks]; updated[i] = { ...updated[i], done: !updated[i].done }; setSubtasks(updated); }
            }} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0',
              borderBottom: '1px solid var(--border)', cursor: 'pointer',
            }}>
              <span style={{ fontSize: 14 }}>{st.done ? '✅' : '⬜'}</span>
              <span style={{ fontSize: 13, color: st.done ? 'var(--t3)' : 'var(--t1)', textDecoration: st.done ? 'line-through' : 'none' }}>{st.title}</span>
            </div>
          ))}
        </div>
      )}

      {/* 80% Intervention */}
      {show80Intervention && (
        <div style={{
          background: 'color-mix(in srgb, var(--green) 8%, transparent)',
          border: '1px solid color-mix(in srgb, var(--green) 20%, transparent)',
          borderRadius: 12, padding: '14px 16px', marginBottom: 16, textAlign: 'left',
        }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--green)', marginBottom: 4 }}>
            {t('blocks.almostThere')}
          </div>
          <div style={{ fontSize: 12, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 8 }}>
            {t(`blocks.lastMileHint_${typeConfig.coachTone === 'direct_braking' ? 'hi' : typeConfig.coachTone === 'warm_activating' ? 'i' : 'c'}`)}
          </div>
          <Button onClick={() => setShow80Intervention(false)} variant="ghost" style={{ fontSize: 11 }}>
            {t('blocks.gotIt')}
          </Button>
        </div>
      )}

      {/* Hyperfocus warning */}
      {showHyperfocusWarning && (
        <div style={{ background: 'color-mix(in srgb, var(--signal) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--signal) 19%, transparent)', borderRadius: 12, padding: '12px 16px', marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--signal)' }}>
            {t('blocks.hyperfocusCheck')}
          </div>
          <div style={{ fontSize: 12, color: 'var(--t2)', marginTop: 4 }}>
            {t('blocks.hyperfocusDesc')}
          </div>
        </div>
      )}

      {/* Controls */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        <Button variant="ghost" onClick={() => setPaused(!paused)} style={{ flex: 1 }}>
          {paused ? '▶ ' + t('blocks.timer.resume') : '⏸ ' + t('blocks.timer.pause')}
        </Button>
        <Button onClick={handleDone} style={{ flex: 1 }}>
          {t('blocks.done')}
        </Button>
        <ImpulseGate onConfirm={() => setShowSkipConfirm(true)} label={t('blocks.status.skipped')}>
          {(gate) => (
            <Button variant="ghost" onClick={gate} aria-label={t('blocks.status.skipped')} style={{ minWidth: 'auto', padding: '12px' }}>
              ⏭
            </Button>
          )}
        </ImpulseGate>
      </div>

      {/* Skip confirmation */}
      <Modal open={showSkipConfirm} onClose={() => setShowSkipConfirm(false)} title={t('blocks.status.skipped')}>
        <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 16, lineHeight: 1.5 }}>
          {t('blocks.skipConfirm')}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button variant="ghost" onClick={() => setShowSkipConfirm(false)} style={{ flex: 1 }}>{t('common.cancel')}</Button>
          <Button variant="danger" onClick={() => { setShowSkipConfirm(false); onSkip(); }} style={{ flex: 1 }}>{t('blocks.status.skipped')}</Button>
        </div>
      </Modal>

      {/* GLIDE: Close Ritual Modal with Feedback */}
      <Modal open={showCloseModal} onClose={() => setShowCloseModal(false)} title={t('blocks.closeRitual')}>
        {/* Feedback */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t2)', marginBottom: 8 }}>{t('blocks.howWasIt')}</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
            {FEEDBACK_OPTIONS.map(f => (
              <button key={f.value} onClick={() => setFeedback(f.value)} style={{
                flex: 1, padding: '12px 8px', borderRadius: 10, border: 'none', cursor: 'pointer',
                background: feedback === f.value ? 'var(--signal)' : 'var(--surface)',
                color: feedback === f.value ? 'var(--void)' : 'var(--t2)',
                fontSize: 13, fontWeight: 600, textAlign: 'center',
                borderWidth: 1, borderStyle: 'solid',
                borderColor: feedback === f.value ? 'var(--signal)' : 'var(--border)',
              }}>
                <div style={{ fontSize: 24, marginBottom: 4 }}>{f.emoji}</div>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 12 }}>
          {t('blocks.blockResult')}
        </div>
        <textarea
          value={closeNote}
          onChange={e => setCloseNote(e.target.value)}
          placeholder={t('blocks.resultPlaceholder')}
          aria-label={t('blocks.blockResult')}
          style={{
            width: '100%', minHeight: 80, padding: '10px 12px', borderRadius: 8,
            border: '1px solid var(--border)', background: 'var(--deep)',
            color: 'var(--t1)', fontSize: 13, resize: 'vertical', fontFamily: 'inherit', boxSizing: 'border-box',
          }}
        />
        <Button onClick={handleConfirmClose} style={{ width: '100%', marginTop: 12 }}>
          {t('blocks.completeBlock')}
        </Button>
      </Modal>
    </div>
  );
}
