export default function Pill({ children, color = 'var(--signal)', style }) {
  return (
    <span style={{
      display: 'inline-block',
      padding: '4px 8px',
      borderRadius: 6,
      background: typeof color === 'string' && color.startsWith('var(') ? undefined : (color + '18'),
      color,
      fontSize: 10,
      fontWeight: 700,
      ...style,
    }}>
      {children}
    </span>
  );
}
