import { useState, useMemo, useEffect } from 'react';
import { useT } from '../../../core/i18n';
import { analyzeJSON } from '../../../core/claude';
import { getAllProjects, getAllMicrosteps, completeMicrostep, updateMicrostep, addMicrostep, touchProject } from '../services/projectsDb';
import { buildMicrostepPrompt } from '../prompts/suggestMicrosteps';
import { MICROSTEP_DURATIONS } from '../types';
import { validateMicrostepDuration } from '../services/pgsRules';
import { todayKey } from '../../../utils/formatters';
import Button from '../../../design/Button';
import Card from '../../../design/Card';
import Modal from '../../../design/Modal';

export default function PgsDayView() {
  const { t, lang } = useT();
  const today = todayKey();
  const [projects, setProjects] = useState([]);
  const [allSteps, setAllSteps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAskClaude, setShowAskClaude] = useState(false);
  const [askProject, setAskProject] = useState(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState(null);
  const [showAddStep, setShowAddStep] = useState(false);
  const [newStepTitle, setNewStepTitle] = useState('');
  const [newStepMin, setNewStepMin] = useState(25);
  const [newStepEnergy, setNewStepEnergy] = useState('shallow');
  const [newStepProject, setNewStepProject] = useState(null);

  const refresh = async () => {
    const [p, s] = await Promise.all([getAllProjects(), getAllMicrosteps()]);
    setProjects(p);
    setAllSteps(s);
    setLoading(false);
  };

  useEffect(() => { refresh(); }, []);

  // Today's planned microsteps
  const todaySteps = useMemo(() =>
    allSteps
      .filter(s => s.planned_for === today && s.status !== 'skipped')
      .sort((a, b) => {
        const order = { in_progress: 0, planned: 1, suggested: 2, done: 3, blocked: 4 };
        return (order[a.status] ?? 2) - (order[b.status] ?? 2);
      }),
    [allSteps, today]
  );

  // Build projects grouped
  const buildProjects = projects.filter(p => p.gate === 'build');
  const primaryProject = buildProjects.find(p => p.is_primary);
  const secondaryProjects = buildProjects.filter(p => !p.is_primary);

  // Group today's steps by project
  const stepsByProject = useMemo(() => {
    const map = {};
    todaySteps.forEach(s => {
      const pid = s.project_id || '__unassigned';
      if (!map[pid]) map[pid] = [];
      map[pid].push(s);
    });
    return map;
  }, [todaySteps]);

  const doneCount = todaySteps.filter(s => s.status === 'done').length;

  // ── Actions ──
  const handleComplete = async (step) => {
    await completeMicrostep(step.id, step.estimated_minutes);
    refresh();
  };

  const handlePlanForToday = async (step) => {
    await updateMicrostep(step.id, { planned_for: today, status: 'planned' });
    if (step.project_id) await touchProject(step.project_id);
    refresh();
  };

  const handleAddManualStep = async () => {
    if (!newStepTitle.trim()) return;
    await addMicrostep({
      project_id: newStepProject,
      title: newStepTitle.trim().slice(0, 80),
      estimated_minutes: newStepMin,
      energy_level: newStepEnergy,
      status: 'planned',
      planned_for: today,
      planned_week: null,
      planned_month: null,
      actual_minutes: null,
      blocker_reason: null,
      generated_by: 'user',
      generated_at: new Date().toISOString(),
      parent_microstep_id: null,
      done_at: null,
    });
    setNewStepTitle(''); setShowAddStep(false);
    refresh();
  };

  // ── Claude Ask ──
  const handleAskClaude = async (project) => {
    setAskProject(project);
    setSuggesting(true);
    setSuggestion(null);
    setShowAskClaude(true);

    try {
      const projectSteps = allSteps.filter(s => s.project_id === project.id);
      const recentBlockers = projectSteps.filter(s => s.status === 'blocked').slice(-3);
      const { system, user } = buildMicrostepPrompt({
        project, recentSteps: projectSteps, recentBlockers, energyToday: null, lang,
      });
      const result = await analyzeJSON({ system, userMessage: user, maxTokens: 512 });
      setSuggestion(result);
    } catch {
      setSuggestion({ momentum_assessment: 'Analyse fehlgeschlagen.', microsteps: [], anti_recommendation: null });
    }
    setSuggesting(false);
  };

  const handleAcceptSuggestion = async (ms) => {
    const duration = MICROSTEP_DURATIONS.includes(ms.estimated_minutes) ? ms.estimated_minutes : 25;
    await addMicrostep({
      project_id: askProject?.id || null,
      title: (ms.title || '').slice(0, 80),
      estimated_minutes: duration,
      energy_level: ms.energy_level || 'shallow',
      status: 'planned',
      planned_for: today,
      planned_week: null, planned_month: null,
      actual_minutes: null, blocker_reason: null,
      generated_by: 'claude',
      generated_at: new Date().toISOString(),
      parent_microstep_id: null, done_at: null,
    });
    refresh();
  };

  if (loading) return <div style={{ padding: 24, textAlign: 'center', color: 'var(--t3)' }}>...</div>;

  const ENERGY_ICONS = { deep: '🧠', shallow: '⚡', admin: '📋' };

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em' }}>
            {t('pgs.day.label') || 'HEUTE'}
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--t1)' }}>
            {new Date().toLocaleDateString(lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}
          </div>
        </div>
        <div style={{ fontSize: 14, fontFamily: 'var(--mono)', color: 'var(--signal)', fontWeight: 700 }}>
          {doneCount}/{todaySteps.length}
        </div>
      </div>

      {/* PRIMARY Project */}
      {primaryProject && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--signal)', letterSpacing: '0.05em', marginBottom: 6 }}>
            🎯 PRIMARY
          </div>
          <ProjectStepBlock
            project={primaryProject}
            steps={stepsByProject[primaryProject.id] || []}
            onComplete={handleComplete}
            onAskClaude={() => handleAskClaude(primaryProject)}
            t={t}
          />
        </div>
      )}

      {/* SECONDARY Projects */}
      {secondaryProjects.map(p => (
        <div key={p.id} style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--t3)', letterSpacing: '0.05em', marginBottom: 6 }}>
            ⚡ {p.name}
          </div>
          <ProjectStepBlock
            project={p}
            steps={stepsByProject[p.id] || []}
            onComplete={handleComplete}
            onAskClaude={() => handleAskClaude(p)}
            t={t}
          />
        </div>
      ))}

      {/* Unassigned steps */}
      {(stepsByProject['__unassigned'] || []).length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--t3)', marginBottom: 6 }}>SONSTIGE</div>
          {stepsByProject['__unassigned'].map(s => (
            <MicrostepRow key={s.id} step={s} onComplete={() => handleComplete(s)} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {todaySteps.length === 0 && buildProjects.length > 0 && (
        <Card style={{ textAlign: 'center', padding: 24, marginBottom: 12 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📋</div>
          <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 12 }}>
            {t('pgs.day.noSteps') || 'Keine Mikroschritte fuer heute geplant'}
          </div>
          <Button onClick={() => buildProjects[0] && handleAskClaude(buildProjects[0])} variant="ghost">
            🤖 {t('pgs.day.askClaude') || 'Claude fragen'}
          </Button>
        </Card>
      )}

      {/* Add step */}
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <Button variant="ghost" onClick={() => setShowAddStep(true)} style={{ flex: 1, fontSize: 12 }}>
          + {t('pgs.day.addStep') || 'Schritt hinzufuegen'}
        </Button>
        {buildProjects.length > 0 && (
          <Button variant="ghost" onClick={() => handleAskClaude(buildProjects[0])} style={{ fontSize: 12 }}>
            🤖
          </Button>
        )}
      </div>

      {/* Add Step Modal */}
      {showAddStep && (
        <Modal open={showAddStep} onClose={() => setShowAddStep(false)} title={t('pgs.day.addStep') || 'Schritt hinzufuegen'}>
          <input
            value={newStepTitle} onChange={e => setNewStepTitle(e.target.value)}
            placeholder={t('pgs.day.stepTitlePlaceholder') || 'Was genau?'}
            maxLength={80} autoFocus
            style={{ width: '100%', padding: '12px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--deep)', color: 'var(--t1)', fontSize: 14, boxSizing: 'border-box', marginBottom: 12 }}
          />
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {MICROSTEP_DURATIONS.map(d => (
              <button key={d} onClick={() => setNewStepMin(d)} style={{
                flex: 1, padding: '8px', borderRadius: 6, border: 'none', cursor: 'pointer',
                background: newStepMin === d ? 'var(--signal)' : 'var(--surface)',
                color: newStepMin === d ? 'var(--void)' : 'var(--t2)',
                fontSize: 12, fontWeight: 600,
              }}>{d}m</button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            {['deep', 'shallow', 'admin'].map(e => (
              <button key={e} onClick={() => setNewStepEnergy(e)} style={{
                flex: 1, padding: '8px', borderRadius: 6, border: 'none', cursor: 'pointer',
                background: newStepEnergy === e ? 'var(--teal)' : 'var(--surface)',
                color: newStepEnergy === e ? 'var(--void)' : 'var(--t2)',
                fontSize: 11, fontWeight: 600,
              }}>{ENERGY_ICONS[e]} {e}</button>
            ))}
          </div>
          {buildProjects.length > 0 && (
            <div style={{ display: 'flex', gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
              <button onClick={() => setNewStepProject(null)} style={{
                padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer',
                background: !newStepProject ? 'var(--signal)' : 'var(--surface)',
                color: !newStepProject ? 'var(--void)' : 'var(--t2)', fontSize: 11,
              }}>—</button>
              {buildProjects.map(p => (
                <button key={p.id} onClick={() => setNewStepProject(p.id)} style={{
                  padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer',
                  background: newStepProject === p.id ? 'var(--signal)' : 'var(--surface)',
                  color: newStepProject === p.id ? 'var(--void)' : 'var(--t2)', fontSize: 11,
                }}>{p.name}</button>
              ))}
            </div>
          )}
          <Button onClick={handleAddManualStep} disabled={!newStepTitle.trim()} style={{ width: '100%' }}>
            {t('common.save') || 'Speichern'}
          </Button>
        </Modal>
      )}

      {/* Claude Ask Modal */}
      {showAskClaude && (
        <Modal open={showAskClaude} onClose={() => { setShowAskClaude(false); setSuggestion(null); }} title={`🤖 ${askProject?.name || 'Claude'}`}>
          {suggesting && (
            <div style={{ textAlign: 'center', padding: 24 }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🧠</div>
              <div style={{ fontSize: 13, color: 'var(--t2)' }}>{t('pgs.day.thinking') || 'Claude denkt nach...'}</div>
            </div>
          )}
          {suggestion && (
            <>
              {suggestion.momentum_assessment && (
                <div style={{ fontSize: 12, color: 'var(--t2)', marginBottom: 12, lineHeight: 1.5, fontStyle: 'italic' }}>
                  {suggestion.momentum_assessment}
                </div>
              )}
              {suggestion.microsteps?.map((ms, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 12px', borderRadius: 10, marginBottom: 6,
                  background: 'var(--surface)', border: '1px solid var(--border)',
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{ms.title}</div>
                    <div style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--mono)' }}>
                      {ms.estimated_minutes}m · {ENERGY_ICONS[ms.energy_level] || ''} {ms.energy_level}
                    </div>
                  </div>
                  <button onClick={() => handleAcceptSuggestion(ms)} style={{
                    padding: '6px 10px', borderRadius: 6, border: 'none', cursor: 'pointer',
                    background: 'var(--signal)', color: 'var(--void)', fontSize: 10, fontWeight: 700,
                  }}>+ Heute</button>
                </div>
              ))}
              {suggestion.anti_recommendation && (
                <div style={{
                  marginTop: 8, padding: '8px 12px', borderRadius: 8,
                  background: 'color-mix(in srgb, var(--red) 6%, transparent)',
                  border: '1px solid color-mix(in srgb, var(--red) 15%, transparent)',
                  fontSize: 11, color: 'var(--red)',
                }}>
                  ⚠️ {suggestion.anti_recommendation}
                </div>
              )}
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

// ── Sub-components ──

function ProjectStepBlock({ project, steps, onComplete, onAskClaude, t }) {
  return (
    <Card>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)' }}>{project.name}</div>
        <button onClick={onAskClaude} style={{
          padding: '4px 8px', borderRadius: 6, border: 'none', cursor: 'pointer',
          background: 'var(--surface)', color: 'var(--t3)', fontSize: 11,
        }}>🤖</button>
      </div>
      {steps.length === 0 ? (
        <div style={{ fontSize: 11, color: 'var(--t3)', fontStyle: 'italic' }}>
          {t('pgs.day.noStepsForProject') || 'Keine Schritte fuer heute'}
        </div>
      ) : (
        steps.map(s => <MicrostepRow key={s.id} step={s} onComplete={() => onComplete(s)} />)
      )}
    </Card>
  );
}

function MicrostepRow({ step, onComplete }) {
  const isDone = step.status === 'done';
  const ENERGY_ICONS = { deep: '🧠', shallow: '⚡', admin: '📋' };

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      padding: '8px 0', borderBottom: '1px solid var(--border)',
      opacity: isDone ? 0.5 : 1,
    }}>
      <button
        onClick={isDone ? undefined : onComplete}
        disabled={isDone}
        style={{
          width: 24, height: 24, borderRadius: 6, border: 'none', cursor: isDone ? 'default' : 'pointer',
          background: isDone ? 'var(--green)' : 'var(--surface)',
          color: isDone ? 'var(--void)' : 'var(--t3)',
          fontSize: 12, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
      >
        {isDone ? '✓' : ''}
      </button>
      <div style={{ flex: 1 }}>
        <div style={{
          fontSize: 13, fontWeight: 600, color: isDone ? 'var(--t3)' : 'var(--t1)',
          textDecoration: isDone ? 'line-through' : 'none',
        }}>
          {step.title}
        </div>
      </div>
      <div style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--mono)', whiteSpace: 'nowrap' }}>
        {ENERGY_ICONS[step.energy_level] || ''} {step.estimated_minutes}m
      </div>
    </div>
  );
}
