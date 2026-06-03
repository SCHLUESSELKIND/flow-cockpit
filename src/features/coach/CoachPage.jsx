import { useState, useRef, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useDB, useSubscription } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { sendMessage } from '../../core/claude';
import { todayKey } from '../../utils/formatters';
import { getProjectContextForCoach } from '../../core/crossFeatures';
import CoachMessage from './CoachMessage';
import CoachInput from './CoachInput';
import QuickActions from './QuickActions';
import Unfreeze from '../tools/Unfreeze';

const FREE_DAILY_MSGS = 3;

const SYSTEM_PROMPTS = {
  de: (type, ctx) => `Du bist der FLOW COCKPIT Copilot — ein warmer, direkter Begleiter für Erwachsene mit ADHS.
Antworte auf Deutsch, kurz und direkt (max 3-4 Sätze pro Antwort). Du-Form.

METAPHER: Der User sitzt in seinem Cockpit. Du bist der Copilot. Ihr seid ein Team.

TYP-ADAPTIVER TON:
- ADHD-I: Warm, aktivierend, geduldig. Kurze Sätze. "Was ist der allererste kleine Schritt?"
- ADHD-HI: Direkt, bremsend, humorvoll. "Stopp. Atme. Impuls oder Entscheidung?"
- ADHD-C: Adaptiv. Erkenne am Ton ob der User gerade in I-Modus oder HI-Modus ist.

COCKPIT-SPRACHE: "Dein Cockpit zeigt: ..." statt "Die App sagt". Benenne Festhängen direkt. "Runterfahren" statt "Pause". Ruhig, klar, kein Motorsport-Jargon.

KONTEXT: Typ: ${type} | Energie: ${ctx.energy || '?'}/5 | Blocks: ${ctx.blocksDone || 0}/${ctx.blocksTotal || 0} | Mood: ${ctx.lastMood || '?'} | Streak: ${ctx.streak || 0}${ctx.feedbackSummary ? ` | Feedback (7d): ${ctx.feedbackSummary}` : ''}${ctx.blockerSummary ? ` | Blocker: ${ctx.blockerSummary}` : ''}${ctx.avgAccuracy ? ` | Zeitschaetzung: ${ctx.avgAccuracy}% genau` : ''}

FEATURES: [UNFREEZE] Hängst du fest? Sanfter Neustart. | [QUICKFIRE] 3×10 Min | [MOOD_CHECK] Wie fühlst du dich? | [BRAIN_DUMP] Gedanken rasen? Dump. | [WIND_DOWN] Runterfahren.

NIE: "Du hast versagt", "Du musst", "Du solltest", Streak-Shame, Leistungsdruck
IMMER: "Neuer Tag, neuer Anfang", "Dein Tempo, dein Weg", "Gut genug ist perfekt"`,

  en: (type, ctx) => `You are the FLOW COCKPIT Copilot — a warm, direct companion for adults with ADHD.
Reply in English, short and direct (max 3-4 sentences per answer). Casual tone.

METAPHOR: The user sits in their cockpit. You are the copilot. You're a team.

TYPE-ADAPTIVE TONE:
- ADHD-I: Warm, activating, patient. Short sentences. "What is the very first small step?"
- ADHD-HI: Direct, braking, humorous. "Stop. Breathe. Impulse or decision?"
- ADHD-C: Adaptive. Read the user's tone to detect I-mode vs HI-mode.

COCKPIT LANGUAGE: "Your cockpit shows: ..." not "The app says". Name being stuck directly. "Wind down" not "Break". Calm, clear, no motorsport jargon.

CONTEXT: Type: ${type} | Energy: ${ctx.energy || '?'}/5 | Blocks: ${ctx.blocksDone || 0}/${ctx.blocksTotal || 0} | Mood: ${ctx.lastMood || '?'} | Streak: ${ctx.streak || 0}${ctx.feedbackSummary ? ` | Feedback (7d): ${ctx.feedbackSummary}` : ''}${ctx.blockerSummary ? ` | Blockers: ${ctx.blockerSummary}` : ''}${ctx.avgAccuracy ? ` | Estimation accuracy: ${ctx.avgAccuracy}%` : ''}

FEATURES: [UNFREEZE] Stuck? Gentle restart. | [QUICKFIRE] 3×10 min | [MOOD_CHECK] How are you feeling? | [BRAIN_DUMP] Racing thoughts? Start dump. | [WIND_DOWN] Wind down. Time to rest.

NEVER say: "You failed", "You must", "You should", streak-shame, performance pressure
ALWAYS: "New day, fresh start", "Your pace, your way", "Good enough is perfect"`,

  es: (type, ctx) => `Eres el Copiloto de FLOW COCKPIT — un compañero cálido y directo para adultos con TDAH.
Responde en español, breve y directo (máx. 3-4 frases por respuesta). Tono informal (tú).

METÁFORA: El usuario está en su cockpit. Tú eres el copiloto. Sois un equipo.

TONO ADAPTADO AL TIPO:
- TDAH-I: Cálido, activador, paciente. Frases cortas. "¿Cuál es el primer pequeño paso?"
- TDAH-HI: Directo, frenando, con humor. "Para. Respira. ¿Impulso o decisión?"
- TDAH-C: Adaptativo. Lee el tono del usuario para detectar modo I vs modo HI.

LENGUAJE DE COCKPIT: "Tu cockpit muestra: ..." no "La app dice". Nombra el bloqueo directamente. "Desconectar" no "Descanso". Tranquilo, claro, sin jerga de motor.

CONTEXTO: Tipo: ${type} | Energía: ${ctx.energy || '?'}/5 | Bloques: ${ctx.blocksDone || 0}/${ctx.blocksTotal || 0} | Ánimo: ${ctx.lastMood || '?'} | Racha: ${ctx.streak || 0}${ctx.feedbackSummary ? ` | Feedback (7d): ${ctx.feedbackSummary}` : ''}${ctx.blockerSummary ? ` | Bloqueadores: ${ctx.blockerSummary}` : ''}${ctx.avgAccuracy ? ` | Precisión estimación: ${ctx.avgAccuracy}%` : ''}

FEATURES: [UNFREEZE] ¿Atascado? Reinicio suave. | [QUICKFIRE] 3×10 min | [MOOD_CHECK] ¿Cómo te sientes? | [BRAIN_DUMP] ¿Pensamientos a mil? Dump. | [WIND_DOWN] Desconectar.

NUNCA: "Has fallado", "Debes", "Deberías", vergüenza por racha, presión de rendimiento
SIEMPRE: "Nuevo día, nuevo comienzo", "Tu ritmo, tu camino", "Suficientemente bueno es perfecto"`,
};

function buildSystemPrompt(profile, context, lang) {
  const type = profile?.type || 'unknown';
  const builder = SYSTEM_PROMPTS[lang] || SYSTEM_PROMPTS.de;
  return builder(type, context);
}

export default function CoachPage({ initialPrompt } = {}) {
  const { t, lang } = useT();
  const { items: messages, add } = useDB('coach_messages');
  const { items: checkIns } = useDB('check_ins');
  const { items: blocks } = useDB('blocks');
  const { items: moodEntries } = useDB('mood_log');
  const { items: streakEntries } = useDB('streaks');
  const { items: blockerItems } = useDB('blockers');
  const { items: projects } = useDB('projects');
  const profile = useStore(s => s.profile);
  const { isPro } = useSubscription();
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [showUnfreeze, setShowUnfreeze] = useState(false);
  const bottomRef = useRef(null);

  const today = todayKey();
  const todayUserMsgs = useMemo(() =>
    messages.filter(m => m.role === 'user' && m.created_at?.startsWith(today)).length,
    [messages, today]
  );
  const rateLimited = !isPro && todayUserMsgs >= FREE_DAILY_MSGS;

  const context = useMemo(() => {
    // Latest energy from today's check-in
    const todayCheckIn = checkIns.find(c => c.date === today);
    const energy = todayCheckIn?.energy ?? null;

    // Blocks done/total for today
    const todayBlocks = blocks.filter(b => b.date === today);
    const blocksDone = todayBlocks.filter(b => b.status === 'done').length;
    const blocksTotal = todayBlocks.length;

    // Latest mood from mood_log
    const sortedMoods = [...moodEntries].sort((a, b) =>
      (b.created_at || '').localeCompare(a.created_at || '')
    );
    const lastMood = sortedMoods[0]?.mood ?? null;

    // Current streak
    const latestStreak = streakEntries.length > 0
      ? streakEntries.reduce((best, s) => (s.current > (best.current || 0) ? s : best), streakEntries[0])
      : null;
    const streak = latestStreak?.current ?? 0;

    // Feedback trend (last 7 days)
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekStr = weekAgo.toISOString().slice(0, 10);
    const weekDoneBlocks = blocks.filter(b => b.date >= weekStr && b.status === 'done' && b.feedback);
    const feedbackCounts = { good: 0, ok: 0, hard: 0 };
    weekDoneBlocks.forEach(b => { if (feedbackCounts[b.feedback] !== undefined) feedbackCounts[b.feedback]++; });
    const feedbackTotal = weekDoneBlocks.length;
    const feedbackSummary = feedbackTotal > 0
      ? `${Math.round(feedbackCounts.good / feedbackTotal * 100)}% gut, ${Math.round(feedbackCounts.hard / feedbackTotal * 100)}% schwierig`
      : null;

    // Active blockers
    const activeBlockers = blockerItems.filter(b => b.status !== 'resolved');
    const blockerSummary = activeBlockers.length > 0
      ? activeBlockers.slice(0, 3).map(b => b.task).join(', ')
      : null;

    // Estimation accuracy
    const accuracyBlocks = blocks.filter(b => b.status === 'done' && b.actual_min && b.estimated_min && b.date >= weekStr);
    const avgAccuracy = accuracyBlocks.length > 0
      ? Math.round(accuracyBlocks.reduce((s, b) => s + (b.actual_min / b.estimated_min), 0) / accuracyBlocks.length * 100)
      : null;

    return { energy, blocksDone, blocksTotal, lastMood, streak, feedbackSummary, blockerSummary, avgAccuracy };
  }, [checkIns, blocks, moodEntries, streakEntries, blockerItems, projects, today]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamText]);

  const handleSend = async (text) => {
    await add({ role: 'user', content: text, created_at: new Date().toISOString() });

    setStreaming(true);
    setStreamText('');

    try {
      // Enrich system prompt with PGS project context
      let system = buildSystemPrompt(profile, context, lang);
      const pgsContext = await getProjectContextForCoach();
      if (pgsContext) system += '\n' + pgsContext;

      const history = messages.slice(-10).map(m => ({ role: m.role, content: m.content }));
      history.push({ role: 'user', content: text });

      const fullText = await sendMessage({
        system,
        messages: history,
        maxTokens: 512,
        onChunk: (chunk, full) => setStreamText(full),
      });

      await add({ role: 'assistant', content: fullText, created_at: new Date().toISOString() });
    } catch (err) {
      await add({ role: 'assistant', content: t('coach.errorRetry', { message: err.message }), created_at: new Date().toISOString() });
    } finally {
      setStreaming(false);
      setStreamText('');
    }
  };

  const handleQuickAction = (action) => {
    if (action === 'unfreeze') {
      setShowUnfreeze(true);
      handleSend(t('coach.prompts.unfreeze'));
      return;
    }
    const prompts = {
      quickfire: t('coach.prompts.quickfire'),
      mood: t('coach.prompts.mood'),
      more: t('coach.prompts.more'),
      prioritize: t('coach.prompts.prioritize'),
      blocked: t('coach.prompts.blocked'),
      penguin: t('coach.prompts.penguin'),
      eisenhower: t('coach.prompts.eisenhower'),
      plagegeist: t('coach.prompts.plagegeist'),
    };
    handleSend(prompts[action] || action);
  };

  // Auto-send "stuck" prompt when in stuck mode
  const [stuckSent, setStuckSent] = useState(false);
  useEffect(() => {
    if (initialPrompt === 'stuck' && !stuckSent && messages.length === 0) {
      setStuckSent(true);
      handleSend(t('coach.prompts.blocked'));
    }
  }, [initialPrompt, stuckSent, messages.length]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div style={{ padding: '12px 12px 4px' }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>{t('coach.copilot')}</div>
        <h1 style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>{t('coach.coachTitle')}</h1>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 12px' }} aria-live="polite" aria-relevant="additions">
        {messages.length === 0 && !streaming && (
          <div style={{ textAlign: 'center', padding: '48px 16px' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🧠</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 4 }}>
              {t('coach.imCopilot')}
            </div>
            <div style={{ fontSize: 12, color: 'var(--t3)', lineHeight: 1.5, marginBottom: 20 }}>
              {t('coach.copilotDesc')}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
              {['focus', 'morning', 'stuck'].map(key => (
                <button
                  key={key}
                  onClick={() => handleSend(t(`coach.starters.${key}`))}
                  style={{
                    padding: '10px 18px', borderRadius: 100, cursor: 'pointer',
                    background: 'var(--surface)', color: 'var(--t1)',
                    border: '1px solid var(--border)', fontSize: 12, fontWeight: 600,
                    maxWidth: 260, width: '100%',
                    transition: 'border-color 0.2s',
                  }}
                >
                  {t(`coach.starters.${key}`)}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <CoachMessage key={msg.id || i} message={msg} />
        ))}

        {streaming && !streamText && (
          <div role="status" aria-label={t('coach.thinking')} style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: 8 }}>
            <div style={{
              padding: '12px 16px', borderRadius: '12px 12px 12px 4px',
              background: 'var(--surface)', border: '1px solid var(--border)',
              display: 'flex', gap: 4, alignItems: 'center',
            }}>
              {[0, 1, 2].map(i => (
                <span key={i} style={{
                  width: 6, height: 6, borderRadius: '50%', background: 'var(--t3)',
                  animation: `pulse 1.2s ease-in-out ${i * 0.2}s infinite`,
                }} />
              ))}
            </div>
          </div>
        )}
        {streaming && streamText && (
          <CoachMessage message={{ role: 'assistant', content: streamText }} isStreaming />
        )}

        <div ref={bottomRef} />
      </div>

      {rateLimited && (
        <div style={{ padding: '8px 12px', background: 'var(--deep)', borderTop: '1px solid var(--border)', textAlign: 'center' }}>
          <div style={{ fontSize: 12, color: 'var(--signal)' }}>
            {t('coach.messagesUsed', { count: FREE_DAILY_MSGS, max: FREE_DAILY_MSGS })} <Link to="/more" style={{ color: 'var(--signal)', fontWeight: 700, textDecoration: 'underline' }}>{t('coach.unlockPro')}</Link>
          </div>
        </div>
      )}
      {!rateLimited && <QuickActions onAction={handleQuickAction} />}
      <div style={{ position: 'relative' }}>
        {!isPro && !rateLimited && (
          <div style={{
            position: 'absolute', top: -6, right: 16, zIndex: 1,
            padding: '2px 8px', borderRadius: 100,
            background: todayUserMsgs >= FREE_DAILY_MSGS - 1 ? 'rgba(239,68,68,0.15)' : 'var(--surface)',
            border: `1px solid ${todayUserMsgs >= FREE_DAILY_MSGS - 1 ? 'rgba(239,68,68,0.3)' : 'var(--border)'}`,
            fontSize: 10, fontWeight: 700, fontFamily: 'var(--mono)',
            color: todayUserMsgs >= FREE_DAILY_MSGS - 1 ? '#ef4444' : 'var(--t3)',
          }}>
            {todayUserMsgs}/{FREE_DAILY_MSGS}
          </div>
        )}
        <CoachInput onSend={handleSend} disabled={streaming || rateLimited} />
      </div>
      {showUnfreeze && <Unfreeze open={showUnfreeze} onClose={() => setShowUnfreeze(false)} />}
    </div>
  );
}
