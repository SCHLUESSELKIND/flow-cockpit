import { useState, useEffect, useCallback } from 'react';
import { useStore } from '../core/store';
import { getTypeConfig } from '../utils/typeConfig';
import { useT } from '../core/i18n';

const GATE_SECONDS = 3;

/**
 * ImpulseGate — 3-second confirmation delay for destructive actions.
 * Only activates for ADHD-HI and ADHD-C users (impulse control support).
 * ADHD-I users get instant confirmation (no impulse issue).
 *
 * Usage:
 *   <ImpulseGate onConfirm={handleDelete} label="Loeschen">
 *     {(gate) => <button onClick={gate}>Loeschen</button>}
 *   </ImpulseGate>
 */
export default function ImpulseGate({ onConfirm, label, children }) {
  const { t } = useT();
  const profile = useStore(s => s.profile);
  const typeConfig = getTypeConfig(profile?.type);
  const needsGate = typeConfig.coachTone !== 'warm_activating'; // HI + C get gate

  const [counting, setCounting] = useState(false);
  const [seconds, setSeconds] = useState(GATE_SECONDS);

  useEffect(() => {
    if (!counting) return;
    if (seconds <= 0) {
      setCounting(false);
      setSeconds(GATE_SECONDS);
      onConfirm();
      return;
    }
    const timer = setTimeout(() => setSeconds(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [counting, seconds, onConfirm]);

  const handleTrigger = useCallback(() => {
    if (!needsGate) {
      onConfirm();
      return;
    }
    setCounting(true);
    setSeconds(GATE_SECONDS);
  }, [needsGate, onConfirm]);

  const handleCancel = useCallback(() => {
    setCounting(false);
    setSeconds(GATE_SECONDS);
  }, []);

  if (counting) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        padding: '6px 12px', borderRadius: 12,
        background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
        animation: 'impulseGateIn 0.2s ease-out',
      }}>
        <div style={{
          width: 28, height: 28, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(239,68,68,0.15)', color: '#ef4444',
          fontSize: 14, fontWeight: 800, fontFamily: 'var(--mono)',
        }}>
          {seconds}
        </div>
        <span style={{ fontSize: 11, color: 'var(--t2)', fontWeight: 600, flex: 1 }}>
          {t('impulseGate.confirm', { action: label })}
        </span>
        <button
          onClick={handleCancel}
          style={{
            padding: '4px 10px', borderRadius: 8, border: '1px solid var(--border)',
            background: 'var(--surface)', color: 'var(--t2)',
            fontSize: 11, fontWeight: 600, cursor: 'pointer',
          }}
        >
          {t('impulseGate.cancel')}
        </button>
      </div>
    );
  }

  return children(handleTrigger);
}
