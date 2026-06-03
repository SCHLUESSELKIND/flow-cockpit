import { useState, useEffect, useMemo } from 'react';
import { useDB } from '../../core/hooks';
import { dbGetAll, dbPut } from '../../core/db';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { sendMessage } from '../../core/claude';
import { getTypeConfig } from '../../utils/typeConfig';
import Card from '../../design/Card';
import Button from '../../design/Button';

/**
 * Cockpit Brain — Weekly synthesis briefing.
 * Uses Opus 4.6 (max 1-2x per week per user).
 * Pulls from: check-ins, blocks, mood, projects, streaks.
 *
 * Shows as a dismissable card on Dashboard when available.
 * Cached encrypted in IndexedDB (kv_cache) to avoid repeated calls.
 */

const COOLDOWN_DAYS = 5; // Min days between briefings

const BRIEFING_PROMPTS = {
  de: (ctx) => `Du bist das Cockpit-Brain von FLOW COCKPIT. Erstelle ein kurzes Wochen-Briefing (max 4-5 Saetze).

DATEN DER LETZTEN 7 TAGE:
- Blocks erledigt: ${ctx.blocksDone}/${ctx.blocksTotal}
- Completion Rate: ${ctx.completionRate}%
- Check-ins: ${ctx.checkinCount}/7
- Durchschnittliche Energie: ${ctx.avgEnergy}/5
- Vorherrschende Stimmung: ${ctx.dominantMood || '?'}
- Aktive Projekte: ${ctx.activeProjects}
- Streak: ${ctx.streak} Tage

STIL: Cockpit-Metaphorik. Warm, ehrlich, kurz. Kein Druck. "Dein Cockpit zeigt..." Format.
Wenn die Woche gut war: anerkennen. Wenn nicht: normalisieren + 1 konkreter Vorschlag.

Antworte NUR mit dem Briefing-Text (kein JSON, kein Markup).`,

  en: (ctx) => `You are the Cockpit Brain of FLOW COCKPIT. Create a short weekly briefing (max 4-5 sentences).

LAST 7 DAYS DATA:
- Blocks done: ${ctx.blocksDone}/${ctx.blocksTotal}
- Completion rate: ${ctx.completionRate}%
- Check-ins: ${ctx.checkinCount}/7
- Average energy: ${ctx.avgEnergy}/5
- Dominant mood: ${ctx.dominantMood || '?'}
- Active projects: ${ctx.activeProjects}
- Streak: ${ctx.streak} days

STYLE: Cockpit metaphor. Warm, honest, short. No pressure. "Your cockpit shows..." format.
If the week was good: acknowledge. If not: normalize + 1 concrete suggestion.

Reply ONLY with the briefing text (no JSON, no markup).`,

  es: (ctx) => `Eres el Cockpit Brain de FLOW COCKPIT. Crea un breve informe semanal (max 4-5 frases).

DATOS DE LOS ULTIMOS 7 DIAS:
- Bloques hechos: ${ctx.blocksDone}/${ctx.blocksTotal}
- Tasa de completado: ${ctx.completionRate}%
- Check-ins: ${ctx.checkinCount}/7
- Energia promedio: ${ctx.avgEnergy}/5
- Animo dominante: ${ctx.dominantMood || '?'}
- Proyectos activos: ${ctx.activeProjects}
- Racha: ${ctx.streak} dias

ESTILO: Metafora de cockpit. Calido, honesto, breve. Sin presion. Formato "Tu cockpit muestra...".
Si la semana fue buena: reconocerlo. Si no: normalizar + 1 sugerencia concreta.

Responde SOLO con el texto del informe (sin JSON, sin markup).`,
};

export default function CockpitBrain() {
  const { t, lang } = useT();
  const profile = useStore(s => s.profile);
  const config = getTypeConfig(profile?.type);
  const { items: blocks } = useDB('blocks');
  const { items: checkIns } = useDB('check_ins');
  const { items: moodLogs } = useDB('mood_log');
  const { items: streaks } = useDB('streaks');

  const [briefing, setBriefing] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [canGenerate, setCanGenerate] = useState(false);
  const [cacheId, setCacheId] = useState(null);

  // Load cached briefing from encrypted IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await dbGetAll('kv_cache');
        const row = rows.find(r => r.key === 'weekly_briefing');
        if (cancelled) return;
        if (row) {
          setCacheId(row.id);
          const ageDays = (Date.now() - (row.updated_at || 0)) / (1000 * 60 * 60 * 24);
          if (ageDays < COOLDOWN_DAYS) { setBriefing(row.text); setCanGenerate(false); }
          else setCanGenerate(true);
        } else {
          setCanGenerate(true);
        }
      } catch { if (!cancelled) setCanGenerate(true); }
    })();
    return () => { cancelled = true; };
  }, []);

  // Context for Claude
  const context = useMemo(() => {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekStr = weekAgo.toISOString().slice(0, 10);

    const weekBlocks = blocks.filter(b => b.date >= weekStr);
    const blocksDone = weekBlocks.filter(b => b.status === 'done').length;
    const blocksTotal = weekBlocks.length;
    const completionRate = blocksTotal > 0 ? Math.round((blocksDone / blocksTotal) * 100) : 0;

    const weekCheckins = checkIns.filter(c => c.date >= weekStr);
    const checkinCount = weekCheckins.length;
    const avgEnergy = weekCheckins.length > 0
      ? (weekCheckins.reduce((s, c) => s + (c.energy || 3), 0) / weekCheckins.length).toFixed(1)
      : '?';

    const weekMoods = moodLogs.filter(m => m.created_at >= weekStr);
    const moodCounts = {};
    weekMoods.forEach(m => { moodCounts[m.mood] = (moodCounts[m.mood] || 0) + 1; });
    const dominantMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

    const streak = streaks[0]?.current || 0;

    // Count active PGS projects (best effort)
    const activeProjects = '?'; // Will be populated from PGS if available

    return { blocksDone, blocksTotal, completionRate, checkinCount, avgEnergy, dominantMood, activeProjects, streak };
  }, [blocks, checkIns, moodLogs, streaks]);

  const generateBriefing = async () => {
    setLoading(true);
    try {
      const promptBuilder = BRIEFING_PROMPTS[lang] || BRIEFING_PROMPTS.de;
      const system = promptBuilder(context);

      // Use Opus for synthesis (high quality, rare call)
      const text = await sendMessage({
        system,
        messages: [{ role: 'user', content: 'Erstelle mein Wochen-Briefing.' }],
        maxTokens: 300,
      });

      setBriefing(text);
      setCanGenerate(false);
      const saved = await dbPut('kv_cache', { ...(cacheId ? { id: cacheId } : {}), key: 'weekly_briefing', text, updated_at: Date.now() });
      if (!cacheId && saved) setCacheId(saved);
    } catch (e) {
      console.warn('[CockpitBrain] Failed:', e);
    }
    setLoading(false);
  };

  if (dismissed) return null;

  // Show briefing if cached
  if (briefing) {
    return (
      <Card accent={config.color} style={{
        marginBottom: 10,
        background: `linear-gradient(135deg, ${config.color}08 0%, transparent 60%)`,
        border: `1px solid ${config.color}15`,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: config.color, letterSpacing: '0.1em' }}>
            🧠 COCKPIT BRAIN
          </div>
          <button onClick={() => setDismissed(true)} style={{
            background: 'none', border: 'none', color: 'var(--t3)', fontSize: 14, cursor: 'pointer',
          }}>×</button>
        </div>
        <div style={{ fontSize: 13, color: 'var(--t1)', lineHeight: 1.6 }}>
          {briefing}
        </div>
      </Card>
    );
  }

  // Show generate button if cooldown passed and enough data
  if (canGenerate && context.blocksTotal >= 3) {
    return (
      <Card style={{ marginBottom: 10, textAlign: 'center', padding: '12px 16px' }}>
        <Button
          variant="ghost"
          onClick={generateBriefing}
          disabled={loading}
          style={{ fontSize: 12, width: '100%' }}
        >
          {loading ? '🧠 ...' : `🧠 ${t('dashboard.cockpitBrain') || 'Wochen-Briefing generieren'}`}
        </Button>
      </Card>
    );
  }

  return null;
}
