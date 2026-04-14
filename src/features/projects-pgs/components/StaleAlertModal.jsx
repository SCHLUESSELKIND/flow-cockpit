import { useState } from 'react';
import { useT } from '../../../core/i18n';
import { updateProject, addGateTransition, touchProject, addMicrostep } from '../services/projectsDb';
import Button from '../../../design/Button';

/**
 * Stale Alert Modal — shown when a BUILD project has 14+ days without action.
 * Three options: Reactivate, Pause (→ validate), Kill (→ killed)
 * NO "remind me later" — decision NOW per spec.
 */
export default function StaleAlertModal({ project, onClose, onAction }) {
  const { t } = useT();
  const [killing, setKilling] = useState(false);
  const [killReason, setKillReason] = useState('');

  if (!project) return null;

  const handleReactivate = async () => {
    await touchProject(project.id);
    // Add a quick 15min step to get momentum
    await addMicrostep({
      project_id: project.id,
      title: t('pgs.stale.reactivateStep') || 'Kleinster naechster Schritt identifizieren',
      estimated_minutes: 15,
      energy_level: 'shallow',
      status: 'suggested',
      planned_for: new Date().toISOString().slice(0, 10),
      planned_week: null, planned_month: null,
      actual_minutes: null, blocker_reason: null,
      generated_by: 'user',
      generated_at: new Date().toISOString(),
      parent_microstep_id: null, done_at: null,
    });
    onAction?.('reactivate');
    onClose();
  };

  const handlePause = async () => {
    await updateProject(project.id, { gate: 'validate' });
    await addGateTransition({
      project_id: project.id,
      from_gate: 'build',
      to_gate: 'validate',
      reason: `Stale: ${project.stale?.daysSince || 14}+ Tage inaktiv → Pause`,
      triggered_by: 'system_stale',
    });
    onAction?.('pause');
    onClose();
  };

  const handleKill = async () => {
    if (!killReason.trim() && !killing) {
      setKilling(true);
      return;
    }
    await updateProject(project.id, {
      gate: 'killed',
      killed_reason: killReason.trim() || 'Stale — keine Motivation mehr',
      killed_at: new Date().toISOString(),
    });
    await addGateTransition({
      project_id: project.id,
      from_gate: 'build',
      to_gate: 'killed',
      reason: killReason.trim() || 'Stale',
      triggered_by: 'system_stale',
    });
    onAction?.('kill');
    onClose();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000,
      background: 'rgba(0,0,0,0.85)', display: 'flex',
      alignItems: 'center', justifyContent: 'center', padding: 24,
    }}>
      <div style={{
        maxWidth: 380, width: '100%', borderRadius: 20,
        background: 'var(--deep)', border: '1px solid var(--border)',
        padding: 24, position: 'relative',
      }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--red)', letterSpacing: '0.05em', marginBottom: 8 }}>
          ⚠️ {t('pgs.stale.title') || 'EHRLICHE FRAGE'}
        </div>

        <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>
          "{project.name}"
        </h3>

        <p style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 20 }}>
          {t('pgs.stale.message', { days: project.stale?.daysSince || 14 }) ||
            `hat sich seit ${project.stale?.daysSince || 14} Tagen nicht bewegt. Das ist okay. Aber lass uns ehrlich sein:`}
        </p>

        {/* Reactivate */}
        <button onClick={handleReactivate} style={{
          display: 'block', width: '100%', padding: '14px 16px', borderRadius: 12, marginBottom: 8,
          border: '1px solid var(--border)', background: 'var(--surface)',
          cursor: 'pointer', textAlign: 'left',
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--green)' }}>
            {t('pgs.stale.reactivate') || 'Reaktivieren'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>
            {t('pgs.stale.reactivateDesc') || 'Bleibt in BUILD, 1 Schritt fuer heute'}
          </div>
        </button>

        {/* Pause */}
        <button onClick={handlePause} style={{
          display: 'block', width: '100%', padding: '14px 16px', borderRadius: 12, marginBottom: 8,
          border: '1px solid var(--border)', background: 'var(--surface)',
          cursor: 'pointer', textAlign: 'left',
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--blue)' }}>
            {t('pgs.stale.pause') || 'Pausieren'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>
            {t('pgs.stale.pauseDesc') || 'Raus aus WIP, kann jederzeit zurueck'}
          </div>
        </button>

        {/* Kill */}
        <button onClick={handleKill} style={{
          display: 'block', width: '100%', padding: '14px 16px', borderRadius: 12,
          border: '1px solid color-mix(in srgb, var(--red) 30%, transparent)',
          background: 'color-mix(in srgb, var(--red) 4%, transparent)',
          cursor: 'pointer', textAlign: 'left',
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--red)' }}>
            {t('pgs.stale.kill') || 'Killen'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>
            {t('pgs.stale.killDesc') || 'Wandert in den Friedhof mit Lern-Notiz'}
          </div>
        </button>

        {killing && (
          <div style={{ marginTop: 12 }}>
            <input
              value={killReason} onChange={e => setKillReason(e.target.value)}
              placeholder={t('pgs.stale.killReasonPlaceholder') || 'Was hast du gelernt?'}
              autoFocus
              style={{
                width: '100%', padding: '10px 12px', borderRadius: 8,
                border: '1px solid var(--border)', background: 'var(--deep)',
                color: 'var(--t1)', fontSize: 13, boxSizing: 'border-box', marginBottom: 8,
              }}
            />
            <Button onClick={handleKill} style={{ width: '100%', background: 'var(--red)', borderColor: 'var(--red)' }}>
              {t('pgs.stale.confirmKill') || 'Endgueltig killen'}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
