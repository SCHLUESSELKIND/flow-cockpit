export default function Card({ children, accent, style, onClick, 'aria-label': ariaLabel, ...props }) {
  const baseStyle = {
    background: accent
      ? `linear-gradient(135deg, var(--surface) 0%, ${accent}08 100%)`
      : 'var(--surface)',
    borderRadius: 12,
    padding: '16px',
    border: `1px solid ${accent ? accent + '25' : 'var(--border)'}`,
    borderLeft: accent ? `4px solid ${accent}60` : undefined,
    marginBottom: 12,
    cursor: onClick ? 'pointer' : undefined,
    ...style,
  };

  const handleKeyDown = (e) => {
    if (onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick(e);
    }
  };

  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? handleKeyDown : undefined}
      aria-label={onClick ? ariaLabel : undefined}
      style={baseStyle}
      {...props}
    >
      {children}
    </div>
  );
}
