import { useId } from 'react';

export default function Input({ label, type = 'text', id: propId, style, ...props }) {
  const autoId = useId();
  const inputId = propId || autoId;

  return (
    <div style={{ marginBottom: 12 }}>
      {label && (
        <label
          htmlFor={inputId}
          style={{
            display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--t2)',
            marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.05em',
          }}
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        style={{
          width: '100%', padding: '12px 16px', borderRadius: 8,
          border: '1px solid var(--border)', background: 'var(--surface)',
          color: 'var(--t1)', fontSize: 14, boxSizing: 'border-box',
          ...style,
        }}
        {...props}
      />
    </div>
  );
}
