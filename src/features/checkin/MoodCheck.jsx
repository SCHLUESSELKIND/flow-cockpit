import { useState } from 'react';
import { useDB } from '../../core/hooks';
import { useT } from '../../core/i18n';
import Button from '../../design/Button';
import Modal from '../../design/Modal';

const INTENSITIES = [1, 2, 3, 4, 5];

export default function MoodCheck({ open, onClose }) {
  const { t } = useT();

  const MOODS = [
    { emoji: '😊', label: t('mood.moods.good'), color: 'var(--green)' },
    { emoji: '😌', label: t('mood.calm'), color: 'var(--teal)' },
    { emoji: '😐', label: t('brainDump.sentimentNeutral'), color: 'var(--t2)' },
    { emoji: '😤', label: t('mood.frustrated'), color: 'var(--red)' },
    { emoji: '😰', label: t('mood.anxious'), color: 'var(--purple)' },
    { emoji: '😢', label: t('mood.sad'), color: 'var(--blue)' },
    { emoji: '💔', label: t('mood.hurt'), color: 'var(--red)' },
    { emoji: '💪', label: t('mood.strong'), color: 'var(--lime)' },
  ];
  const [selectedMood, setSelectedMood] = useState(null);
  const [intensity, setIntensity] = useState(3);
  const [trigger, setTrigger] = useState('');
  const [note, setNote] = useState('');
  const { add } = useDB('mood_log');

  const handleSave = async () => {
    if (!selectedMood) return;
    await add({
      mood: selectedMood.emoji,
      intensity,
      trigger,
      note,
      created_at: new Date().toISOString(),
    });
    onClose();
    setSelectedMood(null);
    setIntensity(3);
    setTrigger('');
    setNote('');
  };

  return (
    <Modal open={open} onClose={onClose} title={t('mood.howFeeling')}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 16 }}>
        {MOODS.map(m => (
          <button key={m.emoji} onClick={() => setSelectedMood(m)} style={{
            padding: '12px 4px', borderRadius: 8, border: 'none', cursor: 'pointer',
            background: selectedMood?.emoji === m.emoji ? `color-mix(in srgb, ${m.color} 13%, transparent)` : 'var(--surface)',
            borderWidth: 1, borderStyle: 'solid',
            borderColor: selectedMood?.emoji === m.emoji ? m.color : 'var(--border)',
            textAlign: 'center',
          }}>
            <div style={{ fontSize: 28 }}>{m.emoji}</div>
            <div style={{ fontSize: 9, color: 'var(--t2)', marginTop: 4, fontWeight: 600 }}>{m.label}</div>
          </button>
        ))}
      </div>

      {selectedMood && (
        <>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, color: 'var(--t2)', fontWeight: 600, marginBottom: 6, display: 'block' }}>{t('mood.intensity')}</label>
            <div style={{ display: 'flex', gap: 6 }}>
              {INTENSITIES.map(i => (
                <button key={i} onClick={() => setIntensity(i)} style={{
                  flex: 1, padding: '10px', borderRadius: 8, border: 'none', cursor: 'pointer',
                  background: intensity === i ? selectedMood.color : 'var(--surface)',
                  color: intensity === i ? 'var(--void)' : 'var(--t2)',
                  fontWeight: 700, fontSize: 14,
                  borderWidth: 1, borderStyle: 'solid',
                  borderColor: intensity === i ? selectedMood.color : 'var(--border)',
                }}>
                  {i}
                </button>
              ))}
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, color: 'var(--t2)', fontWeight: 600, marginBottom: 4, display: 'block' }}>{t('mood.triggerOptional')}</label>
            <input value={trigger} onChange={e => setTrigger(e.target.value)} placeholder={t('mood.triggerPrompt')}
              style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 13, boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, color: 'var(--t2)', fontWeight: 600, marginBottom: 4, display: 'block' }}>{t('mood.note')}</label>
            <textarea value={note} onChange={e => setNote(e.target.value)} placeholder={t('mood.triggerPlaceholder')}
              style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--t1)', fontSize: 13, boxSizing: 'border-box', resize: 'vertical', minHeight: 48, fontFamily: 'inherit' }}
            />
          </div>

          <Button onClick={handleSave} style={{ width: '100%' }}>
            {selectedMood.emoji} {t('common.save')}
          </Button>
        </>
      )}
    </Modal>
  );
}
