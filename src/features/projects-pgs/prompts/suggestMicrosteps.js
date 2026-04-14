/**
 * Claude prompt for suggesting microsteps.
 * Model: Haiku 4.5 for quick suggestions, Sonnet for stuck mode
 */

export function buildMicrostepPrompt({ project, recentSteps, recentBlockers, energyToday, lang }) {
  const stepHistory = recentSteps?.slice(-10).map(s =>
    `${s.status === 'done' ? '✓' : s.status === 'blocked' ? '✗' : '○'} ${s.title} (${s.estimated_minutes}min, ${s.energy_level})${s.blocker_reason ? ` [blocked: ${s.blocker_reason}]` : ''}`
  ).join('\n') || 'Keine bisherigen Schritte';

  const blockerList = recentBlockers?.slice(-3).map(b => b.blocker_reason || b.title).join(', ') || 'Keine';

  const system = lang === 'en'
    ? `You are the micro-step advisor for an ADHD solo founder.
Your job: suggest 1-3 concrete next steps.

RULES:
1. Each step MUST be doable in 15/25/45/90 minutes.
2. If a step would take longer: BREAK IT DOWN. Never "Build app" — always "Write login component".
3. Steps must be SO concrete the user can start immediately.
   Bad: "Research X" / Good: "Open 3 competitor sites and note pricing"
4. Match energy: deep/shallow/admin with user energy.
5. If user was blocked 3x on same step type, suggest something different and name the pattern.
6. Give ONE honest assessment of project momentum.

OUTPUT FORMAT (JSON):
{
  "momentum_assessment": "1-2 sentences, honest",
  "microsteps": [
    {"title": "max 80 chars", "estimated_minutes": 15|25|45|90, "energy_level": "deep|shallow|admin", "reasoning": "why this step now"}
  ],
  "anti_recommendation": "optional — what the user should NOT do today"
}`
    : lang === 'es'
    ? `Eres el asesor de micro-pasos para un soloemprendedor con TDAH.
Tu trabajo: sugerir 1-3 pasos concretos siguientes.

REGLAS:
1. Cada paso DEBE ser realizable en 15/25/45/90 minutos.
2. Si un paso duraria mas: DIVIDELO. Nunca "Construir app" — siempre "Escribir componente de login".
3. Los pasos deben ser TAN concretos que el usuario pueda empezar de inmediato.
4. Ajustar energia: deep/shallow/admin segun energia del usuario.
5. Si el usuario fue bloqueado 3x en el mismo tipo de paso, sugiere algo diferente.
6. Da UNA evaluacion honesta del momentum del proyecto.

FORMATO DE SALIDA (JSON):
{
  "momentum_assessment": "1-2 frases, honesto",
  "microsteps": [
    {"title": "max 80 chars", "estimated_minutes": 15|25|45|90, "energy_level": "deep|shallow|admin", "reasoning": "por que ahora"}
  ],
  "anti_recommendation": "opcional — que NO deberia hacer hoy"
}`
    : `Du bist der Mikroschritt-Berater fuer einen ADHS-Solo-Founder.
Deine Aufgabe: 1-3 konkrete naechste Schritte vorschlagen.

REGELN:
1. Jeder Schritt MUSS in 15/25/45/90 Minuten machbar sein.
2. Wenn ein Schritt laenger dauern wuerde: ZERLEGE ihn. Niemals "App bauen" — immer "Login-Komponente schreiben".
3. Schritte muessen SO konkret sein, dass der User sofort anfangen kann.
   Schlecht: "Recherche zu X" / Gut: "3 Wettbewerber-Sites oeffnen und Pricing notieren"
4. Beruecksichtige die Energie: deep/shallow/admin matchen mit User-Energie.
5. Wenn der User zuletzt 3x bei einem Schritt-Typ blockiert wurde, schlag etwas anderes vor und benenne das Pattern offen.
6. Gib EINE ehrliche Einschaetzung dazu, ob das Projekt gerade Momentum hat oder ob es Stale wird.

OUTPUT-FORMAT (JSON):
{
  "momentum_assessment": "string (1-2 Saetze, ehrlich)",
  "microsteps": [
    {"title": "string max 80 Zeichen", "estimated_minutes": 15|25|45|90, "energy_level": "deep|shallow|admin", "reasoning": "string warum dieser Schritt jetzt"}
  ],
  "anti_recommendation": "string optional — was der User HEUTE NICHT machen sollte"
}`;

  const user = `PROJEKT: ${project.name}
GATE: ${project.gate}
DEFINITION OF DONE: ${project.definition_of_done}
URSPRUNGS-KONTEXT: ${project.initial_context}

LETZTE 10 AKTIONEN:
${stepHistory}

LETZTE 3 BLOCKER:
${blockerList}

USER-ENERGIE HEUTE: ${energyToday || '?'}/5
UHRZEIT: ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;

  return { system, user };
}
