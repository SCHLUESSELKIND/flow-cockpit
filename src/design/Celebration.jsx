import { useState, useCallback, useEffect, useRef } from 'react';

const DURATION = 1500;

const celebrationStyles = `
@keyframes fc-particle-burst {
  0% { transform: translate(0, 0) scale(1); opacity: 1; }
  100% { transform: translate(var(--dx), var(--dy)) scale(0); opacity: 0; }
}
@keyframes fc-checkmark-pop {
  0% { transform: scale(0); opacity: 0; }
  40% { transform: scale(1.3); opacity: 1; }
  60% { transform: scale(0.95); }
  100% { transform: scale(1); opacity: 1; }
}
@keyframes fc-fade-out {
  0% { opacity: 1; }
  100% { opacity: 0; }
}
@keyframes fc-gold-flash {
  0% { opacity: 0; }
  30% { opacity: 0.4; }
  100% { opacity: 0; }
}
@keyframes fc-fade-in {
  0% { opacity: 0; transform: translateY(4px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes fc-star-spin {
  0% { transform: scale(0) rotate(0deg); opacity: 0; }
  50% { transform: scale(1.2) rotate(180deg); opacity: 1; }
  100% { transform: scale(1) rotate(360deg); opacity: 1; }
}
@keyframes fc-ring-expand {
  0% { transform: scale(0); opacity: 0.8; }
  100% { transform: scale(2.5); opacity: 0; }
}
`;

// 6 celebration variants for variable reward (prevents habituation)
const VARIANTS = [
  { color: 'var(--signal)', icon: '✓', iconType: 'check', bias: ['ADHD-HI'] },
  { color: 'var(--green)', icon: '⚡', iconType: 'emoji', bias: ['ADHD-I'] },
  { color: 'var(--teal)', icon: '🎯', iconType: 'emoji', bias: ['ADHD-HI'] },
  { color: 'var(--signal)', icon: '💪', iconType: 'emoji', bias: ['ADHD-I'] },
  { color: 'var(--green)', icon: '🔥', iconType: 'emoji', bias: ['ADHD-I'] },
  { color: 'var(--lime)', icon: '✨', iconType: 'emoji', bias: ['ADHD-C'] },
];

// Type-biased random selection: biased variants appear 2x more often
function pickVariant(profileType) {
  const weighted = VARIANTS.flatMap(v =>
    v.bias?.includes(profileType) ? [v, v] : [v]
  );
  return weighted[Math.floor(Math.random() * weighted.length)];
}

const MILESTONE_VARIANT = { color: 'var(--green)', icon: '🏁', iconType: 'emoji', particles: 16 };

function generateParticles(count = 10) {
  const particles = [];
  for (let i = 0; i < count; i++) {
    const angle = (360 / count) * i + (Math.random() * 20 - 10);
    const rad = (angle * Math.PI) / 180;
    const dist = 40 + Math.random() * 40;
    particles.push({
      dx: Math.cos(rad) * dist,
      dy: Math.sin(rad) * dist,
      size: 4 + Math.random() * 4,
      delay: Math.random() * 100,
    });
  }
  return particles;
}

function CelebrationOverlayInner({ variant, onDone }) {
  const v = variant || VARIANTS[Math.floor(Math.random() * VARIANTS.length)];
  const [particles] = useState(() => generateParticles(v.particles || 10));
  const [fading, setFading] = useState(false);
  const [prefersReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  );

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), DURATION - 400);
    const doneTimer = setTimeout(onDone, DURATION);
    return () => { clearTimeout(fadeTimer); clearTimeout(doneTimer); };
  }, [onDone]);

  if (prefersReduced) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
        <div style={{ width: '100%', height: '100%', background: v.color, animation: `fc-gold-flash ${DURATION}ms ease-out forwards` }} />
      </div>
    );
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      pointerEvents: 'none',
      animation: fading ? 'fc-fade-out 400ms ease-out forwards' : undefined,
    }}>
      {/* Ring expand */}
      <div style={{
        position: 'absolute', width: 60, height: 60, borderRadius: '50%',
        border: `3px solid ${v.color}`, opacity: 0,
        animation: `fc-ring-expand 600ms 50ms ease-out forwards`,
      }} />
      {/* Particles */}
      {particles.map((p, i) => (
        <div key={i} style={{
          position: 'absolute', width: p.size, height: p.size, borderRadius: '50%',
          background: v.color,
          '--dx': `${p.dx}px`, '--dy': `${p.dy}px`,
          animation: `fc-particle-burst 700ms ${p.delay}ms cubic-bezier(0.25, 0.46, 0.45, 0.94) forwards`,
          opacity: 0,
        }} />
      ))}
      {/* Icon */}
      {v.iconType === 'check' ? (
        <svg width="48" height="48" viewBox="0 0 48 48" style={{ animation: 'fc-checkmark-pop 500ms 100ms ease-out forwards', opacity: 0 }}>
          <circle cx="24" cy="24" r="22" fill={v.color} opacity="0.15" />
          <path d="M14 24 L21 31 L34 17" fill="none" stroke={v.color} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <div style={{ fontSize: 40, animation: 'fc-star-spin 600ms 100ms ease-out forwards', opacity: 0 }}>
          {v.icon}
        </div>
      )}
    </div>
  );
}

export function useCelebration(profileType) {
  const [state, setState] = useState({ visible: false, variant: null });
  const styleInjectedRef = useRef(false);

  useEffect(() => {
    if (styleInjectedRef.current) return;
    const existing = document.getElementById('fc-celebration-styles');
    if (!existing) {
      const style = document.createElement('style');
      style.id = 'fc-celebration-styles';
      style.textContent = celebrationStyles;
      document.head.appendChild(style);
    }
    styleInjectedRef.current = true;
  }, []);

  const celebrate = useCallback(() => {
    setState({ visible: true, variant: pickVariant(profileType) });
    if (navigator.vibrate) { try { navigator.vibrate(50); } catch { /* unsupported */ } }
  }, [profileType]);

  const celebrateVariant = useCallback((type) => {
    const v = type === 'milestone' ? MILESTONE_VARIANT : pickVariant(profileType);
    setState({ visible: true, variant: v });
    if (navigator.vibrate) { try { navigator.vibrate(type === 'milestone' ? [50, 30, 50, 30, 50] : 50); } catch { /* unsupported */ } }
  }, []);

  const handleDone = useCallback(() => setState({ visible: false, variant: null }), []);

  const CelebrationOverlay = state.visible
    ? () => <CelebrationOverlayInner variant={state.variant} onDone={handleDone} />
    : () => null;

  return { celebrate, celebrateVariant, CelebrationOverlay };
}
