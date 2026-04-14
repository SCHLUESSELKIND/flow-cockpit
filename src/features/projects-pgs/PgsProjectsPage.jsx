import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../core/i18n';
import { getAllProjects } from './services/projectsDb';
import { useStaleDetection } from './hooks/useStaleDetection';
import PgsDayView from './components/PgsDayView';
import PgsWeekView from './components/PgsWeekView';
import PgsMonthView from './components/PgsMonthView';
import ProjectOnboarding from './components/ProjectOnboarding';
import StaleAlertModal from './components/StaleAlertModal';
import WeeklyReviewFlow from './components/WeeklyReviewFlow';
import Button from '../../design/Button';
import Card from '../../design/Card';

const GATE_LABELS = {
  inbox: '📥', validate: '🔍', build: '🔨',
  launch: '🚀', maintain: '🔧', killed: '💀',
};

export default function PgsProjectsPage() {
  const { t } = useT();
  const navigate = useNavigate();
  const [view, setView] = useState('day'); // day, week, month, list
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const { staleProject, dismiss, refresh: refreshStale } = useStaleDetection();

  const loadProjects = async () => {
    const p = await getAllProjects();
    setProjects(p);
    setLoading(false);
  };

  useEffect(() => { loadProjects(); }, []);

  const views = ['day', 'week', 'month', 'list'];
  const viewLabels = {
    day: t('pgs.views.day') || 'Tag',
    week: t('pgs.views.week') || 'Woche',
    month: t('pgs.views.month') || 'Monat',
    list: t('pgs.views.list') || 'Alle',
  };

  const buildCount = projects.filter(p => p.gate === 'build').length;
  const inboxCount = projects.filter(p => p.gate === 'inbox').length;

  return (
    <div style={{ padding: '16px 12px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em' }}>
            PROJECTS
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>
            {t('pgs.title') || 'Projekte'}
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--signal)' }}>
            {buildCount}/5 BUILD
          </span>
          <Button onClick={() => setShowOnboarding(true)} style={{ padding: '6px 12px', fontSize: 12 }}>
            +
          </Button>
        </div>
      </div>

      {/* View tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16 }}>
        {views.map(v => (
          <button key={v} onClick={() => setView(v)} style={{
            flex: 1, padding: '8px', borderRadius: 8, border: 'none', cursor: 'pointer',
            background: view === v ? 'var(--signal)' : 'var(--surface)',
            color: view === v ? 'var(--void)' : 'var(--t2)',
            fontSize: 11, fontWeight: 700,
            borderWidth: 1, borderStyle: 'solid',
            borderColor: view === v ? 'var(--signal)' : 'var(--border)',
          }}>
            {viewLabels[v]}
          </button>
        ))}
      </div>

      {/* Content */}
      {view === 'day' && <PgsDayView />}
      {view === 'week' && <PgsWeekView />}
      {view === 'month' && <PgsMonthView />}

      {view === 'list' && (
        <div>
          {loading ? (
            <div style={{ textAlign: 'center', padding: 24, color: 'var(--t3)' }}>...</div>
          ) : projects.length === 0 ? (
            <Card style={{ textAlign: 'center', padding: 32 }}>
              <div style={{ fontSize: 40, marginBottom: 12 }}>🚀</div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 4 }}>
                {t('pgs.empty') || 'Noch keine Projekte'}
              </div>
              <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 16 }}>
                {t('pgs.emptyHint') || 'Starte mit deinem ersten Projekt — 90 Sekunden Setup.'}
              </div>
              <Button onClick={() => setShowOnboarding(true)}>
                {t('pgs.newProject') || '+ Neues Projekt'}
              </Button>
            </Card>
          ) : (
            <>
              {/* Group by gate */}
              {['build', 'validate', 'inbox', 'launch', 'maintain', 'killed'].map(gate => {
                const gateProjects = projects.filter(p => p.gate === gate);
                if (gateProjects.length === 0) return null;
                return (
                  <div key={gate} style={{ marginBottom: 16 }}>
                    <div style={{
                      fontSize: 10, fontWeight: 700, color: 'var(--t3)',
                      letterSpacing: '0.05em', marginBottom: 6,
                      display: 'flex', alignItems: 'center', gap: 4,
                    }}>
                      {GATE_LABELS[gate]} {gate.toUpperCase()} ({gateProjects.length})
                    </div>
                    {gateProjects.map(p => (
                      <Card key={p.id} style={{
                        marginBottom: 6, cursor: 'pointer',
                        opacity: gate === 'killed' ? 0.4 : 1,
                        borderLeft: p.is_primary ? '3px solid var(--signal)' : undefined,
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)' }}>
                              {p.is_primary && '🎯 '}{p.name}
                            </div>
                            {p.definition_of_done && (
                              <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>
                                {p.definition_of_done.slice(0, 60)}{p.definition_of_done.length > 60 ? '...' : ''}
                              </div>
                            )}
                          </div>
                          {p.killed_reason && (
                            <span style={{ fontSize: 10, color: 'var(--t3)' }}>
                              {p.killed_reason.slice(0, 30)}
                            </span>
                          )}
                        </div>
                      </Card>
                    ))}
                  </div>
                );
              })}

              {/* Weekly Review trigger (visible on Sundays or manual) */}
              <Button variant="ghost" onClick={() => setShowReview(true)} style={{ width: '100%', marginTop: 8 }}>
                🪞 {t('pgs.weeklyReview') || 'Weekly Review starten'}
              </Button>
            </>
          )}
        </div>
      )}

      {/* Onboarding */}
      <ProjectOnboarding
        open={showOnboarding}
        onClose={() => setShowOnboarding(false)}
        onCreated={() => { loadProjects(); refreshStale(); }}
        existingProjects={projects}
      />

      {/* Stale Alert */}
      {staleProject && (
        <StaleAlertModal
          project={staleProject}
          onClose={() => dismiss(staleProject.id)}
          onAction={() => { loadProjects(); refreshStale(); }}
        />
      )}

      {/* Weekly Review */}
      <WeeklyReviewFlow
        open={showReview}
        onClose={() => { setShowReview(false); loadProjects(); }}
      />
    </div>
  );
}
