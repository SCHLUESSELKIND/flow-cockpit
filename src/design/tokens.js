export const colors = {
  void: '#0A0C11',
  deep: '#0F1118',
  surface: '#141720',
  border: '#1C2030',
  signal: '#D4A24A',
  teal: '#4AADA8',
  red: '#CF5F5F',
  green: '#6BBF7B',
  blue: '#54A8E8',
  pink: '#E84393',
  purple: '#9878C4',
  lime: '#B8D44A',
  t1: '#E6E3DB',
  t2: '#9A978F',
  t3: '#A09A94',  // improved contrast (was #8A8580)
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const radii = {
  sm: 4,
  card: 12,
  pill: 6,
  button: 8,
  input: 8,
  fab: '50%',
  modal: 16,
};

export const fonts = {
  sans: "'DM Sans', -apple-system, system-ui, sans-serif",
  mono: "'JetBrains Mono', monospace",
};

export const typography = {
  h1: { fontSize: 28, fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.02em' },
  h2: { fontSize: 20, fontWeight: 700, lineHeight: 1.2, letterSpacing: '-0.01em' },
  h3: { fontSize: 16, fontWeight: 700, lineHeight: 1.3 },
  body: { fontSize: 14, fontWeight: 400, lineHeight: 1.5 },
  caption: { fontSize: 12, fontWeight: 500, lineHeight: 1.4 },
  label: { fontSize: 12, fontWeight: 600, lineHeight: 1.2, letterSpacing: '0.05em', textTransform: 'uppercase' },
  small: { fontSize: 10, fontWeight: 600, lineHeight: 1.3 },
};

export const shadows = {
  sm: '0 2px 8px rgba(0,0,0,0.2)',
  md: '0 4px 16px rgba(0,0,0,0.25)',
  lg: '0 8px 32px rgba(0,0,0,0.3)',
  xl: '0 16px 48px rgba(0,0,0,0.4)',
  signal: '0 4px 20px rgba(212, 162, 74, 0.3)',
};

export const zIndex = {
  base: 0,
  dropdown: 100,
  sticky: 200,
  fab: 900,
  bottomNav: 1000,
  modal: 2000,
  toast: 3000,
  tooltip: 4000,
};

export const transitions = {
  fast: '0.1s ease-out',
  base: '0.15s ease-out',
  slow: '0.25s ease-out',
  modal: '0.2s ease-out',
};
