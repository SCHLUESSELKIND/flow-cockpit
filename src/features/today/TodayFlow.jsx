import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useDB } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { todayKey } from '../../utils/formatters';
import { getTypeConfig } from '../../utils/typeConfig';
import { analyzeJSON } from '../../core/claude';
import VoiceCapture from '../brain-dump/VoiceCapture';
import BlockCard from '../blocks/BlockCard';
import BlockCreator from '../blocks/BlockCreator';
import FocusTimer from '../blocks/FocusTimer';
import QuickfireMode from '../blocks/QuickfireMode';
import Button from '../../design/Button';
import Card from '../../design/Card';

// Claude generates time blocks from brain dump input
const PLAN_PROMPTS = {
  de: (projectNames) => `Du bist der FLOW COCKPIT-Tagesplaner für einen ADHS-Erwachsenen.
Der User hat gerade einen Brain Dump gemacht. Erstelle daraus einen realistischen Tagesplan.

REGELN:
1. Max. 5 Blöcke für den Tag (ADHSler überschätzen sich)
2. Jeder Block: 15, 25, 45 oder 90 Minuten
3. Energy-Level pro Block: "deep" (hohe Konzentration), "shallow" (leichte Aufgabe), "admin" (organisatorisch)
4. Wenn möglich, Blöcke Projekten zuordnen
5. Deep Work zuerst (Vormittag), Admin am Ende

Verfügbare Projekte: ${projectNames}

Antworte NUR als JSON:
{"blocks":[{"title":"...","estimated_min":25,"energy":"deep|shallow|admin","project_name":"...oder null","priority":"high|medium|low"}],"summary":"1-Satz Plan-Zusammenfassung"}`,

  en: (projectNames) => `You are the FLOW COCKPIT day planner for an adult with ADHD.
The user just did a brain dump. Create a realistic day plan from it.

RULES:
1. Max 5 blocks for the day (ADHD brains overestimate)
2. Each block: 15, 25, 45, or 90 minutes
3. Energy level per block: "deep" (high focus), "shallow" (light task), "admin" (organizational)
4. Assign blocks to projects when possible
5. Deep work first (morning), admin last

Available projects: ${projectNames}

Reply ONLY as JSON:
{"blocks":[{"title":"...","estimated_min":25,"energy":"deep|shallow|admin","project_name":"...or null","priority":"high|medium|low"}],"summary":"1-sentence plan summary"}`,

  es: (projectNames) => `Eres el planificador diario de FLOW COCKPIT para un adulto con TDAH.
El usuario acaba de hacer un brain dump. Crea un plan diario realista.

REGLAS:
1. Máx. 5 bloques por día (los cerebros TDAH sobreestiman)
2. Cada bloque: 15, 25, 45 o 90 minutos
3. Nivel de energía por bloque: "deep" (alta concentración), "shallow" (tarea ligera), "admin" (organizativo)
4. Asigna bloques a proyectos cuando sea posible
5. Deep work primero (mañana), admin al final

Proyectos disponibles: ${projectNames}

Responde SOLO como JSON:
{"blocks":[{"title":"...","estimated_min":25,"energy":"deep|shallow|admin","project_name":"...o null","priority":"high|medium|low"}],"summary":"resumen del plan en 1 frase"}`,
};

export default function TodayFlow() {
  const { t, lang } = useT();
  const { items: blocks, add: addBlock, update: updateBlock, remove: removeBlock, refresh } = useDB('blocks');
  const { items: dumps, add: addDump } = useDB('brain_dumps');
  const { items: allProjects } = useDB('pgs_projects');
  const projects = allProjects.filter(p => p.gate !== 'killed');
  const profile = useStore(s => s.profile);
  const typeConfig = getTypeConfig(profile?.type);

  const [mode, setMode] = useState('planner'); // 'planner' | 'dump' | 'generating' | 'review'
  const [showCreator, setShowCreator] = useState(false);
  const [showQuickfire, setShowQuickfire] = useState(false);
  const [editingBlock, setEditingBlock] = useState(null);
  const [activeBlock, setActiveBlock] = useState(null);
  const [generatedPlan, setGeneratedPlan] = useState(null);
  const [planSummary, setPlanSummary] = useState('');

  const today = todayKey();
  const todayBlocks = useMemo(() =>
    blocks.filter(b => b.date === today).sort((a, b) => {
      const order = { active: 0, pending: 1, done: 2, skipped: 3 };
      return (order[a.status] ?? 1) - (order[b.status] ?? 1);
    }),
    [blocks, today]
  );

  const done = todayBlocks.filter(b => b.status === 'done').length;
  const total = todayBlocks.length;

  // Brain Dump → Claude generates blocks
  const handleDumpResult = async (dump) => {
    // Save the dump
    await addDump({
      ...dump,
      kanban_column: dump.category === 'idea' ? 'ideas'
        : dump.category === 'task' ? 'tasks'
        : dump.category === 'thought' || dump.category === 'frustration' ? 'reflections'
        : 'inbox',
      created_at: new Date().toISOString(),
    });

    // Generate day plan from dump
    setMode('generating');
    try {
      const projectNames = projects.map(p => p.name).join(', ') || '-';
      const prompt = (PLAN_PROMPTS[lang] || PLAN_PROMPTS.de)(projectNames);

      const result = await analyzeJSON({
        system: prompt,
        userMessage: `Brain Dump:\n${dump.transcript}\n\nZusammenfassung: ${dump.summary}\nKategorie: ${dump.category}\nPriorität: ${dump.priority}`,
      });

      setGeneratedPlan(result.blocks || []);
      setPlanSummary(result.summary || '');
      setMode('review');
    } catch {
      // Fallback: go back to planner
      setMode('planner');
    }
  };

  // Accept generated plan → create blocks
  const handleAcceptPlan = async () => {
    for (const block of generatedPlan) {
      const matchingProject = projects.find(p =>
        block.project_name && p.name.toLowerCase().includes(block.project_name.toLowerCase())
      );
      await addBlock({
        title: block.title,
        date: today,
        estimated_min: block.estimated_min || 25,
        type: block.energy || 'focus',
        priority: block.priority || 'medium',
        project_id: matchingProject?.id || null,
        status: 'pending',
        subtasks: [],
        created_at: new Date().toISOString(),
      });
    }
    setGeneratedPlan(null);
    setPlanSummary('');
    setMode('planner');
  };

  // Block actions
  const handleStartBlock = (block) => {
    setActiveBlock(block);
    updateBlock({ ...block, status: 'active', started_at: new Date().toISOString() });
  };

  const handleCompleteBlock = async (block, closeNote, updatedSubtasks, feedback) => {
    await updateBlock({
      ...block,
      status: 'done',
      completed_at: new Date().toISOString(),
      close_note: closeNote,
      subtasks: updatedSubtasks || block.subtasks,
      feedback: feedback || block.feedback,
      actual_min: Math.round((Date.now() - new Date(block.started_at).getTime()) / 60000),
    });
    setActiveBlock(null);
    refresh();
  };

  const handleSkipBlock = async (block) => {
    await updateBlock({ ...block, status: 'skipped' });
    setActiveBlock(null);
  };

  const handleEditSave = async (blockData) => {
    if (blockData._delete) {
      await removeBlock(blockData.id);
      setEditingBlock(null);
      return;
    }
    await updateBlock(blockData);
    setEditingBlock(null);
  };

  // Focus Timer view
  if (activeBlock) {
    return (
      <FocusTimer
        block={activeBlock}
        typeConfig={typeConfig}
        onComplete={(note, subtasks, feedback) => handleCompleteBlock(activeBlock, note, subtasks, feedback)}
        onSkip={() => handleSkipBlock(activeBlock)}
        onBack={() => setActiveBlock(null)}
      />
    );
  }

  // Generating view
  if (mode === 'generating') {
    return (
      <div style={{ padding: '16px 12px', textAlign: 'center', paddingTop: 80 }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>🧠</div>
        <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 8 }}>
          {t('today.generating')}
        </div>
        <div style={{ fontSize: 12, color: 'var(--t3)' }}>
          {t('today.generatingHint')}
        </div>
      </div>
    );
  }

  // Review generated plan
  if (mode === 'review' && generatedPlan) {
    return (
      <div style={{ padding: '16px 12px' }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {t('today.planReview')}
        </div>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em', marginBottom: 8 }}>
          {t('today.yourPlan')}
        </h1>

        {planSummary && (
          <Card style={{ marginBottom: 12, background: 'color-mix(in srgb, var(--signal) 6%, transparent)', border: '1px solid color-mix(in srgb, var(--signal) 15%, transparent)' }}>
            <div style={{ fontSize: 12, color: 'var(--signal)', fontWeight: 600 }}>🧠 {planSummary}</div>
          </Card>
        )}

        {generatedPlan.map((block, i) => {
          const energyColors = { deep: 'var(--blue)', shallow: 'var(--teal)', admin: 'var(--t3)' };
          const energyLabels = { deep: 'DEEP', shallow: 'SHALLOW', admin: 'ADMIN' };
          return (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '12px 14px', borderRadius: 12, marginBottom: 8,
              background: 'var(--surface)', border: '1px solid var(--border)',
            }}>
              <div style={{
                width: 3, height: 28, borderRadius: 2, flexShrink: 0,
                background: energyColors[block.energy] || 'var(--signal)',
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{block.title}</div>
                <div style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--mono)', marginTop: 2 }}>
                  {block.estimated_min} min · {energyLabels[block.energy] || 'FOCUS'}
                  {block.project_name ? ` · ${block.project_name}` : ''}
                </div>
              </div>
            </div>
          );
        })}

        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <Button onClick={handleAcceptPlan} style={{ flex: 1 }}>
            {t('today.acceptPlan')}
          </Button>
          <Button variant="ghost" onClick={() => { setGeneratedPlan(null); setMode('planner'); }}>
            {t('today.editManually')}
          </Button>
        </div>
      </div>
    );
  }

  // Main Planner view
  return (
    <div style={{ padding: '16px 12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            {t('today.label')}
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>
            {t('today.title')}
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {dumps.length > 0 && (
            <Link to="/dumps" aria-label={t('brainDump.dumpsTitle') || 'Dumps'} style={{
              display: 'inline-flex', alignItems: 'center', gap: 4, padding: '8px 12px',
              fontSize: 12, fontWeight: 600, color: 'var(--t2)',
              border: '1px solid var(--border)', borderRadius: 8,
            }}>
              📥 {dumps.length}
            </Link>
          )}
          <Button onClick={() => setMode('dump')} style={{ padding: '8px 14px', fontSize: 12 }}>
            🎙 {t('today.brainDump')}
          </Button>
        </div>
      </div>

      {/* Progress */}
      {total > 0 && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 11, color: 'var(--t3)' }}>{done}/{total} {t('today.blocksDone')}</span>
            <span style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--signal)' }}>
              {total > 0 ? Math.round((done / total) * 100) : 0}%
            </span>
          </div>
          <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
            <div style={{ height: '100%', background: 'var(--green)', borderRadius: 2, width: `${total > 0 ? (done / total) * 100 : 0}%`, transition: 'width 0.3s' }} />
          </div>
        </>
      )}

      {/* Empty state */}
      {todayBlocks.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--t2)' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🧠</div>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>{t('today.noBlocks')}</div>
          <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 16 }}>{t('today.startWithDump')}</div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Button onClick={() => setMode('dump')}>🎙 {t('today.brainDump')}</Button>
            <Button variant="ghost" onClick={() => setShowCreator(true)}>{t('blocks.create')}</Button>
            <Button variant="ghost" onClick={() => setShowQuickfire(true)}>⚡ {t('blocks.quickfire.title')}</Button>
          </div>
        </div>
      ) : (
        <>
          {todayBlocks.map(block => (
            <BlockCard
              key={block.id}
              block={block}
              onStart={() => handleStartBlock(block)}
              onComplete={() => handleCompleteBlock(block, '')}
              onEdit={() => setEditingBlock(block)}
            />
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
            <Button variant="ghost" onClick={() => setShowCreator(true)} style={{ flex: 1 }}>
              {t('blocks.addBlock')}
            </Button>
            <Button variant="ghost" onClick={() => setShowQuickfire(true)} style={{ flex: 0 }}>
              ⚡
            </Button>
          </div>
        </>
      )}

      {/* Brain Dump overlay */}
      {mode === 'dump' && (
        <VoiceCapture
          onResult={handleDumpResult}
          onClose={() => setMode('planner')}
        />
      )}

      {showQuickfire && (
        <QuickfireMode open={showQuickfire} onClose={() => setShowQuickfire(false)} />
      )}

      {showCreator && (
        <BlockCreator
          typeConfig={typeConfig}
          onSave={async (block) => {
            await addBlock({ ...block, date: today, status: 'pending', created_at: new Date().toISOString() });
            setShowCreator(false);
          }}
          onClose={() => setShowCreator(false)}
        />
      )}

      {editingBlock && (
        <BlockCreator
          typeConfig={typeConfig}
          editBlock={editingBlock}
          onSave={handleEditSave}
          onClose={() => setEditingBlock(null)}
        />
      )}
    </div>
  );
}
