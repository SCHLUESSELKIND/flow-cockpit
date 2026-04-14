import { useState, useEffect } from 'react';
import { useT } from '../../../core/i18n';
import { getAllProjects, addWeeklyReview, updateProject, addGateTransition } from '../services/projectsDb';
import { getStaleStatus, getISOWeek } from '../services/pgsRules';
import Button from '../../../design/Button';
import Card from '../../../design/Card';

/**
 * Weekly Review Flow — guided walk-through of all BUILD projects.
 * Per project asks: Still moving? Still want it? Next step?
 * Decisions: continue, pause, kill, promote_primary
 */
export default function WeeklyReviewFlow({ open, onClose }) {
  const { t } = useT();
  const [projects, setProjects] = useState([]);
  const [current, setCurrent] = useState(0);
  const [decisions, setDecisions] = useState({}); // projectId → { moves, wants, next_step, decision }
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (open) {
      getAllProjects().then(p => {
        const build = p.filter(proj => proj.gate === 'build');
        setProjects(build);
        setCurrent(0);
        setDecisions({});
        setDone(false);
      });
    }
  }, [open]);

  if (!open) return null;

  const project = projects[current];
  const isLast = current === projects.length - 1;
  const currentDecision = decisions[project?.id] || {};

  const setField = (field, value) => {
    setDecisions(prev => ({
      ...prev,
      [project.id]: { ...prev[project.id], [field]: value },
    }));
  };

  const handleNext = () => {
    if (isLast) {
      handleFinish();
    } else {
      setCurrent(c => c + 1);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    try {
      const week = getISOWeek();
      const projectStates = projects.map(p => ({
        project_id: p.id,
        moves: decisions[p.id]?.moves ?? true,
        wants: decisions[p.id]?.wants ?? true,
        next_step: decisions[p.id]?.next_step || '',
      }));
      const decisionList = projects.map(p => ({
        project_id: p.id,
        decision: decisions[p.id]?.decision || 'continue',
      }));

      await addWeeklyReview({ week, project_states: projectStates, decisions: decisionList });

      // Apply decisions
      for (const d of decisionList) {
        if (d.decision === 'pause') {
          await updateProject(d.project_id, { gate: 'validate' });
          await addGateTransition({
            project_id: d.project_id, from_gate: 'build', to_gate: 'validate',
            reason: 'Weekly Review: Pause', triggered_by: 'system_review',
          });
        } else if (d.decision === 'kill') {
          await updateProject(d.project_id, {
            gate: 'killed', killed_reason: 'Weekly Review', killed_at: new Date().toISOString(),
          });
          await addGateTransition({
            project_id: d.project_id, from_gate: 'build', to_gate: 'killed',
            reason: 'Weekly Review: Kill', triggered_by: 'system_review',
          });
        } else if (d.decision === 'promote_primary') {
          // Demote current primary
          for (const p of projects) {
            if (p.is_primary && p.id !== d.project_id) {
              await updateProject(p.id, { is_primary: false });
            }
          }
          await updateProject(d.project_id, { is_primary: true });
        }
      }

      setDone(true);
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <div style={{
        position: 'fixed', inset: 0, zIndex: 3000,
        background: 'var(--void)', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', padding: 24,
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>
          {t('pgs.review.done') || 'Review abgeschlossen'}
        </h2>
        <p style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 16 }}>
          {t('pgs.review.doneDesc') || 'Deine Entscheidungen wurden gespeichert.'}
        </p>
        <Button onClick={onClose}>{t('common.close') || 'Schliessen'}</Button>
      </div>
    );
  }

  if (!project) {
    return (
      <div style={{
        position: 'fixed', inset: 0, zIndex: 3000,
        background: 'var(--void)', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', padding: 24,
      }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🪞</div>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>
          {t('pgs.review.noProjects') || 'Keine Projekte in BUILD'}
        </h2>
        <Button onClick={onClose}>{t('common.close') || 'Schliessen'}</Button>
      </div>
    );
  }

  const stale = getStaleStatus(project);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000,
      background: 'var(--void)', display: 'flex', flexDirection: 'column',
      padding: '24px 16px', overflowY: 'auto',
    }}>
      <button onClick={onClose} style={{
        position: 'absolute', top: 16, right: 16,
        background: 'none', border: 'none', color: 'var(--t3)', fontSize: 24, cursor: 'pointer',
      }}>×</button>

      {/* Progress */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24 }}>
        {projects.map((_, i) => (
          <div key={i} style={{
            flex: 1, height: 4, borderRadius: 2,
            background: i <= current ? 'var(--signal)' : 'var(--border)',
          }} />
        ))}
      </div>

      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--t3)', marginBottom: 8 }}>
        {t('pgs.review.title') || 'WEEKLY REVIEW'} · {current + 1}/{projects.length}
      </div>

      <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', marginBottom: 4 }}>
        {project.name}
      </h2>
      <div style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 20 }}>
        {t('pgs.review.lastAction') || 'Letzte Aktion'}: {stale.daysSince === 0 ? 'heute' : `vor ${stale.daysSince} Tagen`}
      </div>

      {/* Q1: Still moving? */}
      <Card style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>
          {t('pgs.review.q1') || 'Bewegt sich noch?'}
        </div>
        <div style={{ fontSize: 11, color: stale.status === 'active' ? 'var(--green)' : 'var(--red)', marginBottom: 8 }}>
          {stale.daysSince <= 7
            ? (t('pgs.review.q1Active') || `✓ Letzte Aktion vor ${stale.daysSince} Tagen`)
            : (t('pgs.review.q1Stale') || `⚠ ${stale.daysSince} Tage ohne Aktion`)}
        </div>
      </Card>

      {/* Q2: Still want it? */}
      <Card style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>
          {t('pgs.review.q2') || 'Willst du noch?'}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['yes', 'unsure', 'no'].map(v => (
            <button key={v} onClick={() => setField('wants', v === 'yes')} style={{
              flex: 1, padding: '10px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: currentDecision.wants === (v === 'yes') && currentDecision.wants !== undefined
                ? (v === 'yes' ? 'var(--green)' : 'var(--red)') : 'var(--surface)',
              color: currentDecision.wants === (v === 'yes') && currentDecision.wants !== undefined
                ? 'var(--void)' : 'var(--t2)',
              fontSize: 12, fontWeight: 600,
            }}>
              {v === 'yes' ? (t('common.yes') || 'Ja')
                : v === 'unsure' ? (t('common.unsure') || 'Unklar')
                : (t('common.no') || 'Nein')}
            </button>
          ))}
        </div>
      </Card>

      {/* Q3: Next step */}
      <Card style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>
          {t('pgs.review.q3') || 'Naechster konkreter Schritt?'}
        </div>
        <input
          value={currentDecision.next_step || ''}
          onChange={e => setField('next_step', e.target.value)}
          placeholder={t('pgs.review.q3Placeholder') || 'z.B. Hero-Section deployen'}
          style={{
            width: '100%', padding: '10px 12px', borderRadius: 8,
            border: '1px solid var(--border)', background: 'var(--deep)',
            color: 'var(--t1)', fontSize: 13, boxSizing: 'border-box',
          }}
        />
      </Card>

      {/* Decision */}
      <Card style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>
          {t('pgs.review.decision') || 'Entscheidung'}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'continue', label: t('pgs.review.continue') || 'Weitermachen', color: 'var(--green)' },
            { id: 'promote_primary', label: t('pgs.review.promote') || 'Zum Primary', color: 'var(--signal)' },
            { id: 'pause', label: t('pgs.review.pause') || 'Pausieren', color: 'var(--blue)' },
            { id: 'kill', label: t('pgs.review.kill') || 'Killen', color: 'var(--red)' },
          ].map(d => (
            <button key={d.id} onClick={() => setField('decision', d.id)} style={{
              flex: 1, minWidth: 70, padding: '10px 8px', borderRadius: 8,
              border: 'none', cursor: 'pointer',
              background: currentDecision.decision === d.id ? d.color : 'var(--surface)',
              color: currentDecision.decision === d.id ? 'var(--void)' : 'var(--t2)',
              fontSize: 11, fontWeight: 600,
            }}>
              {d.label}
            </button>
          ))}
        </div>
      </Card>

      <Button
        onClick={handleNext}
        disabled={!currentDecision.decision || saving}
        style={{ width: '100%' }}
      >
        {saving ? '...' : isLast
          ? (t('pgs.review.finish') || 'Review abschliessen')
          : (t('pgs.review.next') || 'Naechstes Projekt →')}
      </Button>
    </div>
  );
}
