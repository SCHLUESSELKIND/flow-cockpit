import { useState } from 'react';
import { useDB } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { todayKey } from '../../utils/formatters';
import Button from '../../design/Button';
import Modal from '../../design/Modal';
import { useCelebration } from '../../design/Celebration';

export default function EveningReview({ open, onClose }) {
  const { t } = useT();
  const profileType = useStore(s => s.profile)?.type;
  const { celebrate, CelebrationOverlay } = useCelebration(profileType);
  const toneKey = profileType === 'ADHD-I' ? 'i' : profileType === 'ADHD-HI' ? 'hi' : 'c';
  const [wins, setWins] = useState('');
  const [challenges, setChallenges] = useState('');
  const [grateful, setGrateful] = useState('');
  const [tomorrowPlan, setTomorrowPlan] = useState('');
  const { add: addCoachMsg } = useDB('coach_messages');
  const { add: addReview } = useDB('evening_reviews');

  const handleSave = async () => {
    const now = new Date().toISOString();
    const review = `${t('checkin.dailyReflection')} ${todayKey()}:\n${t('checkin.wentWell')}: ${wins}\n${t('checkin.wasHard')}: ${challenges}\n${t('checkin.gratefulLabel')}: ${grateful}\n${t('checkin.tomorrowPlan')}: ${tomorrowPlan}`;

    // Save structured review for analytics
    await addReview({
      date: todayKey(),
      wins,
      challenges,
      grateful,
      tomorrow_plan: tomorrowPlan,
      created_at: now,
    });

    // Also save as coach message for AI context
    await addCoachMsg({
      role: 'user',
      content: review,
      feature_trigger: 'evening_review',
      created_at: now,
    });

    celebrate();
    onClose();
  };

  const inputStyle = {
    width: '100%', padding: '10px 12px', borderRadius: 8,
    border: '1px solid var(--border)', background: 'var(--surface)',
    color: 'var(--t1)', fontSize: 13, boxSizing: 'border-box',
    resize: 'vertical', minHeight: 48, fontFamily: 'inherit',
  };

  return (
    <Modal open={open} onClose={onClose} title={t('checkin.dailyReflection')}>
      <CelebrationOverlay />
      <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 16, lineHeight: 1.5 }}>
        {t(`checkin.boxStop_${toneKey}`)}
      </div>

      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 11, color: 'var(--green)', fontWeight: 600, marginBottom: 4, display: 'block' }}>{t('checkin.wentWell')}</label>
        <textarea value={wins} onChange={e => setWins(e.target.value)} style={inputStyle} placeholder={t('checkin.winsPlaceholder')} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 11, color: 'var(--red)', fontWeight: 600, marginBottom: 4, display: 'block' }}>{t('checkin.wasHard')}</label>
        <textarea value={challenges} onChange={e => setChallenges(e.target.value)} style={inputStyle} placeholder={t('checkin.challengesPlaceholder')} />
      </div>

      <div style={{ marginBottom: 12 }}>
        <label style={{ fontSize: 11, color: 'var(--signal)', fontWeight: 600, marginBottom: 4, display: 'block' }}>{t('checkin.gratefulLabel')}</label>
        <textarea value={grateful} onChange={e => setGrateful(e.target.value)} style={inputStyle} placeholder={t('checkin.gratefulPlaceholder')} />
      </div>

      <div style={{ marginBottom: 16 }}>
        <label style={{ fontSize: 11, color: 'var(--teal)', fontWeight: 600, marginBottom: 4, display: 'block' }}>{t('checkin.tomorrowPlan')}</label>
        <textarea value={tomorrowPlan} onChange={e => setTomorrowPlan(e.target.value)} style={inputStyle} placeholder={t('checkin.tomorrowPlaceholder')} />
      </div>

      <Button onClick={handleSave} style={{ width: '100%' }}>
        {t('checkin.saveReflection')}
      </Button>
    </Modal>
  );
}
