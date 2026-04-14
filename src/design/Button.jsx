const variants = {
  primary: {
    background: 'var(--signal)',
    color: 'var(--void)',
    border: 'none',
    fontWeight: 600,
    '--hover-bg': 'color-mix(in srgb, var(--signal) 85%, white)',
  },
  secondary: {
    background: 'var(--surface)',
    color: 'var(--t1)',
    border: '1px solid var(--border)',
    fontWeight: 500,
    '--hover-bg': 'var(--deep)',
  },
  ghost: {
    background: 'transparent',
    color: 'var(--t2)',
    border: '1px solid var(--border)',
    fontWeight: 500,
    '--hover-bg': 'color-mix(in srgb, var(--t2) 6%, transparent)',
  },
  danger: {
    background: 'var(--red)',
    color: 'var(--void)',
    border: 'none',
    fontWeight: 600,
    '--hover-bg': 'color-mix(in srgb, var(--red) 85%, white)',
  },
};

export default function Button({ children, variant = 'primary', disabled, style, ...props }) {
  const v = variants[variant] || variants.primary;
  return (
    <button
      disabled={disabled}
      style={{
        padding: '12px 24px',
        borderRadius: 8,
        fontSize: 14,
        cursor: disabled ? 'not-allowed' : 'pointer',
        minHeight: 44,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        opacity: disabled ? 0.5 : 1,
        transition: 'opacity 0.15s, background 0.15s, transform 0.1s',
        ...v,
        ...style,
      }}
      onMouseEnter={e => { if (!disabled) e.currentTarget.style.background = v['--hover-bg']; }}
      onMouseLeave={e => { if (!disabled) e.currentTarget.style.background = style?.background || v.background; }}
      onMouseDown={e => { if (!disabled) e.currentTarget.style.transform = 'scale(0.97)'; }}
      onMouseUp={e => { if (!disabled) e.currentTarget.style.transform = 'scale(1)'; }}
      {...props}
    >
      {children}
    </button>
  );
}
