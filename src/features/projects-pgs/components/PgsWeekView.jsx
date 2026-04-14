import { useState, useEffect, useMemo } from 'react';
import { useT } from '../../../core/i18n';
import { getAllProjects, getAllMicrosteps } from '../services/projectsDb';
import { getStaleStatus, getISOWeek } from '../services/pgsRules';
import Card from '../../../design/Card';

export default function PgsWeekView() {
  const { t, lang } = useT();
  const [projects, setProjects] = useState([]);
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getAllProjects(), getAllMicrosteps()]).then(([p, s]) => {
      setProjects(p); setSteps(s); setLoading(false);
    });
  }, []);

  const currentWeek = getISOWeek();
  const buildProjects = projects.filter(p => p.gate === 'build');

  const projectStats = useMemo(() =>
    buildProjects.map(p => {
      const pSteps = steps.filter(s => s.project_id === p.id && s.planned_week === currentWeek);
      const done = pSteps.filter(s => s.status === 'done').length;
      const total = pSteps.length;
      const stale = getStaleStatus(p);
      // Week goal = first step with planned_week that's not done (simplified)
      const weekGoal = p.week_goal || null;

      return { ...p, weekSteps: pSteps, done, total, stale, weekGoal };
    }),
    [buildProjects, steps, currentWeek]
  );

  if (loading) return <div style={{ padding: 24, textAlign: 'center', color: 'var(--t3)' }}>...</div>;

  const weekLabel = currentWeek.replace('-W', ' · KW');

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em' }}>
          {t('pgs.week.label') || 'DIESE WOCHE'}
        </div>
        <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--t1)' }}>{weekLabel}</div>
      </div>

      {/* Active count */}
      <div style={{ fontSize: 12, color: 'var(--t2)', marginBottom: 12 }}>
        {t('pgs.week.activeProjects') || 'Aktive Projekte'}: {buildProjects.length}/5
      </div>

      {projectStats.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: 24 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>🚀</div>
          <div style={{ fontSize: 13, color: 'var(--t2)' }}>
            {t('pgs.week.noProjects') || 'Keine Projekte in BUILD'}
          </div>
        </Card>
      ) : (
        projectStats.map(p => {
          const progressPct = p.total > 0 ? Math.round((p.done / p.total) * 100) : 0;
          const staleColor = p.stale.status === 'critical' ? 'var(--red)' : p.stale.status === 'warning' ? 'var(--signal)' : 'var(--green)';
          const staleIcon = p.stale.status === 'critical' ? '🔴' : p.stale.status === 'warning' ? '🟡' : '🟢';

          return (
            <Card key={p.id} style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 12 }}>{p.is_primary ? '🎯' : '⚡'}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}>{p.name}</span>
                  </div>
                  {p.weekGoal && (
                    <div style={{ fontSize: 11, color: 'var(--t2)', marginTop: 2 }}>
                      {t('pgs.week.weekGoal') || 'Wochenziel'}: {p.weekGoal}
                    </div>
                  )}
                </div>
                <span style={{ fontSize: 12 }}>{staleIcon}</span>
              </div>

              {/* Progress bar */}
              <div style={{ marginTop: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--mono)' }}>
                    {progressPct}%
                  </span>
                  <span style={{ fontSize: 10, color: 'var(--t3)' }}>
                    {p.done}/{p.total} {t('pgs.week.steps') || 'Schritte'}
                  </span>
                </div>
                <div style={{ height: 4, borderRadius: 2, background: 'var(--border)', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: 2,
                    background: progressPct === 100 ? 'var(--green)' : 'var(--signal)',
                    width: `${progressPct}%`, transition: 'width 0.3s',
                  }} />
                </div>
              </div>

              {/* Last touch */}
              <div style={{ fontSize: 10, color: staleColor, marginTop: 6 }}>
                {t('pgs.week.lastTouch') || 'Letzter Touch'}: {p.stale.daysSince === 0 ? (t('common.today') || 'heute') : `vor ${p.stale.daysSince}T`}
              </div>

              {/* Stale warning */}
              {p.stale.status !== 'active' && (
                <div style={{
                  marginTop: 6, padding: '6px 10px', borderRadius: 6,
                  background: p.stale.status === 'critical' ? 'color-mix(in srgb, var(--red) 8%, transparent)' : 'color-mix(in srgb, var(--signal) 8%, transparent)',
                  fontSize: 11, color: staleColor,
                }}>
                  {p.stale.status === 'critical'
                    ? (t('pgs.week.staleCritical') || `${p.stale.daysSince} Tage ohne Aktion — Pause oder Kill?`)
                    : (t('pgs.week.staleWarning') || `${p.stale.daysSince} Tage seit letzter Aktion`)}
                </div>
              )}
            </Card>
          );
        })
      )}
    </div>
  );
}
