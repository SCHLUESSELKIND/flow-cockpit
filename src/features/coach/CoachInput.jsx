import { useState } from 'react';
import { useT } from '../../core/i18n';

export default function CoachInput({ onSend, disabled }) {
  const { t } = useT();
  const [text, setText] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!text.trim() || disabled) return;
    onSend(text.trim());
    setText('');
  };

  return (
    <form onSubmit={handleSubmit} style={{
      display: 'flex', gap: 8, padding: '8px 12px 12px',
      borderTop: '1px solid var(--border)', background: 'var(--deep)',
    }}>
      <input
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder={t('coach.inputPlaceholder')}
        disabled={disabled}
        style={{
          flex: 1, padding: '12px 14px', borderRadius: 8,
          border: '1px solid var(--border)', background: 'var(--surface)',
          color: 'var(--t1)', fontSize: 14, outline: 'none',
        }}
      />
      <button type="submit" disabled={disabled || !text.trim()} style={{
        padding: '12px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
        background: text.trim() ? 'var(--signal)' : 'var(--surface)',
        color: text.trim() ? 'var(--void)' : 'var(--t3)',
        fontSize: 16, fontWeight: 700,
        opacity: disabled ? 0.5 : 1,
      }}>
        ↑
      </button>
    </form>
  );
}
