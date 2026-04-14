import { useState } from 'react';
import { useT } from '../core/i18n';
import { dbAdd } from '../core/db';
import Card from './Card';

const LS_KEY = 'feedback_last_shown';
const INTERVAL_MS = 90 * 24 * 60 * 60 * 1000; // 90 days
const MIN_ACTIVE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function shouldShow() {
  const firstUse = localStorage.getItem('fc_first_use');
  if (!firstUse) {
    localStorage.setItem('fc_first_use', Date.now().toString());
    return false;
  }
  if (Date.now() - Number(firstUse) < MIN_ACTIVE_MS) return false;

  const lastShown = localStorage.getItem(LS_KEY);
  if (lastShown && Date.now() - Number(lastShown) < INTERVAL_MS) return false;

  return true;
}

function dismiss() {
  localStorage.setItem(LS_KEY, Date.now().toString());
}

export default function FeedbackPrompt() {
  const { t } = useT();
  const [visible, setVisible] = useState(() => shouldShow());
  const [selected, setSelected] = useState(null); // 'up' | 'neutral' | 'down'
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!visible || submitted) return null;

  const handleSelect = (rating) => {
    setSelected(rating);
  };

  const handleDismiss = () => {
    dismiss();
    setVisible(false);
  };

  const handleSubmit = async () => {
    const content = JSON.stringify({
      rating: selected,
      comment: comment.trim() || null,
      timestamp: new Date().toISOString(),
    });
    await dbAdd('coach_messages', {
      role: 'feedback',
      content,
      created_at: new Date().toISOString(),
    });
    dismiss();
    setSubmitted(true);
  };

  const ratings = [
    { key: 'up', emoji: '\uD83D\uDC4D', label: t('feedback.rateGood') },
    { key: 'neutral', emoji: '\uD83D\uDE10', label: t('feedback.rateNeutral') },
    { key: 'down', emoji: '\uD83D\uDC4E', label: t('feedback.rateBad') },
  ];

  return (
    <Card style={{ position: 'relative', marginTop: 12 }}>
      {/* Dismiss button */}
      <button
        onClick={handleDismiss}
        aria-label={t('common.close') || 'Close'}
        style={{
          position: 'absolute', top: 8, right: 10,
          background: 'none', border: 'none', cursor: 'pointer',
          fontSize: 16, color: 'var(--t3)', lineHeight: 1,
          padding: 4,
        }}
      >
        ×
      </button>

      {/* Question */}
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 10, paddingRight: 20 }}>
        {t('feedback.question')}
      </div>

      {/* Rating buttons */}
      <div style={{ display: 'flex', gap: 12, marginBottom: selected ? 12 : 0 }}>
        {ratings.map(r => (
          <button
            key={r.key}
            onClick={() => handleSelect(r.key)}
            aria-label={r.label}
            style={{
              fontSize: 28, background: 'none', border: 'none', cursor: 'pointer',
              opacity: selected && selected !== r.key ? 0.3 : 1,
              transform: selected === r.key ? 'scale(1.2)' : 'scale(1)',
              transition: 'opacity 0.2s, transform 0.2s',
              padding: 4,
            }}
          >
            {r.emoji}
          </button>
        ))}
      </div>

      {/* Comment + Submit (shown after rating selection) */}
      {selected && (
        <div>
          <textarea
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder={t('feedback.commentPlaceholder')}
            rows={2}
            style={{
              width: '100%', boxSizing: 'border-box',
              background: 'var(--deep)', color: 'var(--t1)',
              border: '1px solid var(--border)', borderRadius: 8,
              padding: '8px 10px', fontSize: 12,
              fontFamily: 'inherit', resize: 'none',
            }}
          />
          <button
            onClick={handleSubmit}
            style={{
              marginTop: 8, padding: '8px 20px', borderRadius: 100,
              background: 'var(--signal)', color: 'var(--void)',
              border: 'none', cursor: 'pointer',
              fontSize: 12, fontWeight: 700,
            }}
          >
            {t('feedback.submit')}
          </button>
        </div>
      )}
    </Card>
  );
}
