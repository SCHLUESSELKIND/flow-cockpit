import { useState, useEffect, useMemo } from 'react';
import { useT } from '../../../core/i18n';
import { getAllProjects, getGateHistory } from '../services/projectsDb';
import { getISOMonth } from '../services/pgsRules';
import { GATE_ORDER } from '../types';
import Card from '../../../design/Card';

export default function PgsMonthView() {
  const { t, lang } = useT();
  const [projects, setProjects] = useState([]);
  const [allHistory, setAllHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllProjects().then(async (p) => {
      setProjects(p);
      // Gather all gate history
      const histories = await Promise.all(p.map(proj => getGateHistory(proj.id)));
      setAllHistory(histories.flat());
      setLoading(false);
    });
  }, []);

  const currentMonth = getISOMonth();
  const monthLabel = new Date().toLocaleDateString(
    lang === 'en' ? 'en-US' : lang === 'es' ? 'es-ES' : 'de-DE',
    { month: 'long', year: 'numeric' }
  );
  const dayOfMonth = new Date().getDate();
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();

  const buildProjects = projects.filter(p => p.gate === 'build' || p.gate === 'launch' || p.gate === 'maintain');
  const killedThisMonth = projects.filter(p => p.killed_at?.startsWith(currentMonth)).length;
  const inboxCount = projects.filter(p => p.gate === 'inbox').length;

  const GATE_LABELS = {
    inbox: '📥 Inbox', validate: '🔍 Validate', build: '🔨 Build',
    launch: '🚀 Launch', maintain: '🔧 Maintain', killed: '💀 Killed',
  };

  if (loading) return <div style={{ padding: 24, textAlign: 'center', color: 'var(--t3)' }}>...</div>;

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em' }}>
          {t('pgs.month.label') || 'DIESER MONAT'}
        </div>
        <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--t1)' }}>
          {monthLabel} · Tag {dayOfMonth}/{daysInMonth}
        </div>
      </div>

      {/* Projects with gate targets */}
      {buildProjects.length === 0 ? (
        <Card style={{ textAlign: 'center', padding: 24 }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📊</div>
          <div style={{ fontSize: 13, color: 'var(--t2)' }}>
            {t('pgs.month.noProjects') || 'Keine aktiven Projekte'}
          </div>
        </Card>
      ) : (
        buildProjects.map(p => {
          const gateIndex = GATE_ORDER.indexOf(p.gate);
          const progressPct = Math.round(((gateIndex + 1) / GATE_ORDER.length) * 100);

          return (
            <Card key={p.id} style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 4 }}>
                {p.name}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: 'var(--t3)' }}>
                  {t('pgs.month.currentGate') || 'Ist-Gate'}: {GATE_LABELS[p.gate]}
                </span>
              </div>
              {/* Gate progress */}
              <div style={{ display: 'flex', gap: 3, marginBottom: 6 }}>
                {GATE_ORDER.map((g, i) => (
                  <div key={g} style={{
                    flex: 1, height: 6, borderRadius: 3,
                    background: i <= gateIndex ? 'var(--signal)' : 'var(--border)',
                  }} />
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                {GATE_ORDER.map(g => (
                  <span key={g} style={{
                    fontSize: 8, color: g === p.gate ? 'var(--signal)' : 'var(--t3)',
                    fontWeight: g === p.gate ? 700 : 400,
                  }}>
                    {g.toUpperCase()}
                  </span>
                ))}
              </div>
            </Card>
          );
        })
      )}

      {/* Monthly stats */}
      <Card style={{ marginTop: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, textAlign: 'center' }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)' }}>
              +{inboxCount}
            </div>
            <div style={{ fontSize: 10, color: 'var(--t3)' }}>
              {t('pgs.month.inboxGrowth') || 'Ideen in Inbox'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--red)' }}>
              {killedThisMonth}
            </div>
            <div style={{ fontSize: 10, color: 'var(--t3)' }}>
              {t('pgs.month.killed') || 'Killed diesen Monat'}
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
