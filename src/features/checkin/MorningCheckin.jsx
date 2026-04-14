import { useState } from 'react';
import { useDB } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { todayKey } from '../../utils/formatters';
import Button from '../../design/Button';
import Card from '../../design/Card';
import Modal from '../../design/Modal';
import { useCelebration } from '../../design/Celebration';

const MOODS = ['😊', '😌', '😐', '😤', '😰', '😢', '💪', '🌟'];
const MOOD_LABELS = ['moodHappy', 'moodRelaxed', 'moodNeutral', 'moodFrustrated', 'moodAnxious', 'moodSad', 'moodStrong', 'moodInspired'];

export default function MorningCheckin({ open, onClose }) {
  const { t } = useT();
  const profileType = useStore(s => s.profile)?.type;
  const { celebrate, CelebrationOverlay } = useCelebration(profileType);

  const ENERGY_LEVELS = [
    { value: 1, emoji: '😴', label: t('checkin.energyEmpty') },
    { value: 2, emoji: '😑', label: t('checkin.energyLow') },
    { value: 3, emoji: '😐', label: t('checkin.energyOk') },
    { value: 4, emoji: '😊', label: t('checkin.energyGood') },
    { value: 5, emoji: '🔥', label: t('checkin.energyFull') },
  ];

  const SLEEP_QUALITY = [
    { value: 1, label: t('checkin.sleepBad') },
    { value: 2, label: t('checkin.sleepFair') },
    { value: 3, label: t('checkin.sleepOk') },
    { value: 4, label: t('checkin.sleepGood') },
    { value: 5, label: t('checkin.sleepGreat') },
  ];
  const [step, setStep] = useState(0);
  const [energy, setEnergy] = useState(3);
  const [sleepHours, setSleepHours] = useState(7);
  const [sleepQuality, setSleepQuality] = useState(3);
  const [moved, setMoved] = useState(false);
  const [movedMinutes, setMovedMinutes] = useState(0);
  const [mood, setMood] = useState('😐');
  const [notes] = useState('');
  const [saving, setSaving] = useState(false);
  const { add } = useDB('check_ins');
  const setTodayCheckin = useStore(s => s.setTodayCheckin);

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
    const checkin = {
      date: todayKey(),
      energy,
      sleep_hours: sleepHours,
      sleep_quality: sleepQuality,
      moved,
      moved_minutes: moved ? movedMinutes : 0,
      mood,
      notes,
      createdAt: new Date().toISOString(),
    };
    await add(checkin);
    setTodayCheckin(checkin);
    celebrate();
    onClose();
    } finally {
      setSaving(false);
    }
  };

  const steps = [
    // Energy
    <div key="energy">
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 16 }}>
        {t('checkin.tankLevel')}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        {ENERGY_LEVELS.map(e => (
          <button key={e.value} onClick={() => setEnergy(e.value)} style={{
            flex: 1, padding: '12px 4px', borderRadius: 8, border: 'none', cursor: 'pointer',
            background: energy === e.value ? 'var(--signal)' : 'var(--surface)',
            borderWidth: 1, borderStyle: 'solid',
            borderColor: energy === e.value ? 'var(--signal)' : 'var(--border)',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: 24 }}>{e.emoji}</div>
            <div style={{ fontSize: 9, color: energy === e.value ? 'var(--void)' : 'var(--t3)', marginTop: 4, fontWeight: 600 }}>{e.label}</div>
          </button>
        ))}
      </div>
    </div>,

    // Sleep
    <div key="sleep">
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 16 }}>
        {t('checkin.howSlept')}
      </div>
      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: 11, color: 'var(--t2)', fontWeight: 600 }}>{t('checkin.hours')}</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 8 }}>
          <button onClick={() => setSleepHours(Math.max(0, sleepHours - 0.5))} aria-label={t('aria.decreaseSleep')} style={{ width: 44, height: 44, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 18, cursor: 'pointer' }}>−</button>
          <span style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', fontFamily: 'var(--mono)', minWidth: 48, textAlign: 'center' }}>{sleepHours}</span>
          <button onClick={() => setSleepHours(Math.min(14, sleepHours + 0.5))} aria-label={t('aria.increaseSleep')} style={{ width: 44, height: 44, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 18, cursor: 'pointer' }}>+</button>
        </div>
      </div>
      <div>
        <label style={{ fontSize: 11, color: 'var(--t2)', fontWeight: 600 }}>{t('checkin.quality')}</label>
        <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
          {SLEEP_QUALITY.map(q => (
            <button key={q.value} onClick={() => setSleepQuality(q.value)} style={{
              flex: 1, padding: '10px 4px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: sleepQuality === q.value ? 'var(--teal)' : 'var(--surface)',
              borderWidth: 1, borderStyle: 'solid',
              borderColor: sleepQuality === q.value ? 'var(--teal)' : 'var(--border)',
              color: sleepQuality === q.value ? 'var(--void)' : 'var(--t2)',
              fontSize: 10, fontWeight: 600,
            }}>
              {q.label}
            </button>
          ))}
        </div>
      </div>
    </div>,

    // Movement + Mood
    <div key="mood">
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 16 }}>
        {t('checkin.movementMood')}
      </div>
      <div style={{ marginBottom: 16 }}>
        <button onClick={() => setMoved(!moved)} style={{
          display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '12px 14px',
          borderRadius: 8, border: '1px solid var(--border)', cursor: 'pointer',
          background: moved ? 'color-mix(in srgb, var(--teal) 10%, transparent)' : 'var(--surface)', color: 'var(--t1)', fontSize: 14,
        }}>
          <span>{moved ? '✅' : '⬜'}</span>
          <span>{t('checkin.movedToday')}</span>
        </button>
        {moved && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <input type="number" value={movedMinutes} onChange={e => setMovedMinutes(Number(e.target.value))} min={0} max={300}
              style={{ width: 80, padding: '8px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 14, textAlign: 'center' }}
            />
            <span style={{ fontSize: 12, color: 'var(--t2)' }}>{t('checkin.minutesLabel')}</span>
          </div>
        )}
      </div>
      <div>
        <label style={{ fontSize: 11, color: 'var(--t2)', fontWeight: 600, marginBottom: 8, display: 'block' }}>{t('checkin.moodLabel')}</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {MOODS.map((m, i) => (
            <button key={m} onClick={() => setMood(m)} aria-label={t(`aria.${MOOD_LABELS[i]}`)} style={{
              width: 48, height: 48, borderRadius: 8, border: 'none', cursor: 'pointer',
              background: mood === m ? 'var(--signal)' : 'var(--surface)',
              borderWidth: 1, borderStyle: 'solid',
              borderColor: mood === m ? 'var(--signal)' : 'var(--border)',
              fontSize: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {m}
            </button>
          ))}
        </div>
      </div>
    </div>,
  ];

  return (
    <Modal open={open} onClose={onClose} title={t('checkin.morning.title')}>
      <CelebrationOverlay />
      {steps[step]}
      <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
        {step > 0 && <Button variant="ghost" onClick={() => setStep(step - 1)} style={{ flex: 1 }}>{t('common.back')}</Button>}
        {step < steps.length - 1 ? (
          <Button onClick={() => setStep(step + 1)} style={{ flex: 2 }}>{t('common.next')}</Button>
        ) : (
          <Button onClick={handleSave} disabled={saving} style={{ flex: 2 }}>{saving ? '...' : t('checkin.saveCheckin')}</Button>
        )}
      </div>
    </Modal>
  );
}
