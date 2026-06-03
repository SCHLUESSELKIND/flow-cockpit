import { useState, useRef, useEffect } from 'react';
import { useT } from '../../../core/i18n';
import { analyzeJSON } from '../../../core/claude';
import { addProject, addMicrostep, addGateTransition, addClaudeInteraction } from '../services/projectsDb';
import { canEnterBuild } from '../services/pgsRules';
import { ONBOARDING_PROMPTS } from '../prompts/onboardingAnalysis';
import { MICROSTEP_DURATIONS } from '../types';
import Button from '../../../design/Button';
import Modal from '../../../design/Modal';

const LANG_MAP = { de: 'de-DE', en: 'en-US', es: 'es-ES' };

export default function ProjectOnboarding({ open, onClose, onCreated, existingProjects = [] }) {
  const { t, lang } = useT();
  const [step, setStep] = useState(0); // 0-5
  const [name, setName] = useState('');
  const [dod, setDod] = useState('');
  const [context, setContext] = useState('');
  const [inputMode, setInputMode] = useState(null); // 'voice' | 'text'
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [followUpAnswer, setFollowUpAnswer] = useState('');
  const [saving, setSaving] = useState(false);
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);

  const hasVoice = typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window);

  useEffect(() => {
    return () => {
      clearTimeout(silenceTimerRef.current);
      recognitionRef.current?.stop();
    };
  }, []);

  // ── Voice Recording ──
  const startRecording = () => {
    const SR = window.webkitSpeechRecognition || window.SpeechRecognition;
    const recognition = new SR();
    recognition.lang = LANG_MAP[lang] || 'de-DE';
    recognition.continuous = true;
    recognition.interimResults = true;
    let final = '';

    recognition.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript + ' ';
        else interim += e.results[i][0].transcript;
      }
      setTranscript(final + interim);
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => recognition.stop(), 3000);
    };
    recognition.onend = () => {
      setRecording(false);
      if (final.trim()) setContext(final.trim());
    };
    recognition.onerror = () => setRecording(false);

    recognitionRef.current = recognition;
    recognition.start();
    setRecording(true);
  };

  const stopRecording = () => {
    clearTimeout(silenceTimerRef.current);
    recognitionRef.current?.stop();
    setRecording(false);
  };

  // ── Claude Analysis ──
  const runAnalysis = async () => {
    setAnalyzing(true);
    setStep(4); // Loading screen
    try {
      const projectNames = existingProjects.map(p => p.name).join(', ');
      const promptBuilder = ONBOARDING_PROMPTS[lang] || ONBOARDING_PROMPTS.de;
      const { system, user } = promptBuilder(name, dod, context, projectNames);

      const result = await analyzeJSON({ system, userMessage: user, maxTokens: 512 });
      setAnalysis(result);

      await addClaudeInteraction({
        project_id: null,
        type: 'onboarding',
        prompt_summary: `${name}: ${dod.slice(0, 50)}`,
        response_summary: result.gate_reasoning || '',
        user_action: null,
      });

      setStep(5); // Confirmation screen
    } catch {
      // Fallback: manual gate selection
      setAnalysis({
        suggested_gate: 'inbox',
        gate_reasoning: 'Analyse fehlgeschlagen — manuell zuordnen.',
        microsteps: [],
        follow_up_question: null,
      });
      setStep(5);
    }
    setAnalyzing(false);
  };

  // ── Save Project ──
  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      let gate = analysis?.suggested_gate || 'inbox';

      // WIP check if entering build
      if (gate === 'build') {
        const check = canEnterBuild(existingProjects);
        if (!check.allowed) gate = 'validate'; // Downgrade to validate if WIP full
      }

      const projectId = await addProject({
        name,
        gate,
        is_primary: false,
        definition_of_done: dod,
        initial_context: context,
        validate_who: null,
        validate_what: null,
        validate_why_me: null,
        tech_stack: null,
        deadline: null,
        deadline_type: null,
        energy_profile: null,
        linked_project_ids: [],
        external_links: [],
        killed_reason: null,
        killed_at: null,
      });

      // Record gate transition
      await addGateTransition({
        project_id: projectId,
        from_gate: null,
        to_gate: gate,
        reason: 'Onboarding',
        triggered_by: 'user',
      });

      // Save microsteps
      if (analysis?.microsteps?.length > 0) {
        for (const ms of analysis.microsteps) {
          const duration = MICROSTEP_DURATIONS.includes(ms.estimated_minutes)
            ? ms.estimated_minutes : 25;
          await addMicrostep({
            project_id: projectId,
            title: (ms.title || '').slice(0, 80),
            estimated_minutes: duration,
            energy_level: ms.energy_level || 'shallow',
            status: 'suggested',
            planned_for: null,
            planned_week: null,
            planned_month: null,
            actual_minutes: null,
            blocker_reason: null,
            generated_by: 'claude',
            generated_at: new Date().toISOString(),
            parent_microstep_id: null,
            done_at: null,
          });
        }
      }

      onCreated?.(projectId);
      handleClose();
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setStep(0); setName(''); setDod(''); setContext('');
    setInputMode(null); setTranscript(''); setAnalysis(null);
    setFollowUpAnswer('');
    onClose();
  };

  if (!open) return null;

  const GATE_LABELS = { inbox: '📥 Inbox', validate: '🔍 Validate', build: '🔨 Build' };
  const ENERGY_LABELS = { deep: '🧠 Deep', shallow: '⚡ Shallow', admin: '📋 Admin' };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000,
      background: 'var(--void)', display: 'flex', flexDirection: 'column',
      padding: '24px 16px', overflowY: 'auto',
    }}>
      {/* Close */}
      <button onClick={handleClose} style={{
        position: 'absolute', top: 16, right: 16,
        background: 'none', border: 'none', color: 'var(--t3)', fontSize: 24, cursor: 'pointer',
      }}>×</button>

      {/* Progress dots */}
      <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 24 }}>
        {[0, 1, 2, 3, 4, 5].map(i => (
          <div key={i} style={{
            width: i === step ? 20 : 8, height: 8, borderRadius: 4,
            background: i <= step ? 'var(--signal)' : 'var(--border)',
            transition: 'all 0.2s',
          }} />
        ))}
      </div>

      {/* ── Step 0: Name ── */}
      {step === 0 && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 400, margin: '0 auto', width: '100%' }}>
          <div style={{ fontSize: 13, color: 'var(--t3)', marginBottom: 8 }}>
            {t('pgs.onboarding.step1Label') || 'Schritt 1 von 5'}
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--t1)', marginBottom: 16 }}>
            {t('pgs.onboarding.nameTitle') || 'Wie heisst das Ding?'}
          </h2>
          <input
            value={name} onChange={e => setName(e.target.value)}
            placeholder={t('pgs.onboarding.namePlaceholder') || 'z.B. tomfrerich.de, FLOW COCKPIT, Podcast...'}
            autoFocus maxLength={80}
            style={{
              width: '100%', padding: '16px', borderRadius: 12,
              border: '1px solid var(--border)', background: 'var(--surface)',
              color: 'var(--t1)', fontSize: 18, fontWeight: 600, boxSizing: 'border-box',
            }}
          />
          <div style={{ fontSize: 10, color: 'var(--t3)', marginTop: 4, textAlign: 'right' }}>
            {name.length}/80
          </div>
          <Button onClick={() => setStep(1)} disabled={!name.trim()} style={{ marginTop: 16, width: '100%' }}>
            {t('common.next') || 'Weiter'}
          </Button>
        </div>
      )}

      {/* ── Step 1: Definition of Done ── */}
      {step === 1 && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 400, margin: '0 auto', width: '100%' }}>
          <div style={{ fontSize: 13, color: 'var(--t3)', marginBottom: 8 }}>
            {t('pgs.onboarding.step2Label') || 'Schritt 2 von 5'}
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>
            {t('pgs.onboarding.dodTitle') || 'Woran erkennst du, dass es fertig ist?'}
          </h2>
          <p style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 16, lineHeight: 1.5 }}>
            {t('pgs.onboarding.dodHint') || 'Wenn du das nicht beantworten kannst, ist es noch eine Idee — kein Projekt. Wir speichern es trotzdem.'}
          </p>
          <textarea
            value={dod} onChange={e => setDod(e.target.value)}
            placeholder={t('pgs.onboarding.dodPlaceholder') || '1-3 Saetze: Was muss passiert sein?'}
            rows={4}
            style={{
              width: '100%', padding: '14px', borderRadius: 12,
              border: '1px solid var(--border)', background: 'var(--surface)',
              color: 'var(--t1)', fontSize: 14, resize: 'vertical', boxSizing: 'border-box',
              lineHeight: 1.5,
            }}
          />
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <Button variant="ghost" onClick={() => { setDod(''); setStep(3); }} style={{ flex: 1 }}>
              {t('pgs.onboarding.saveAsIdea') || '→ Inbox (Idee)'}
            </Button>
            <Button onClick={() => setStep(2)} disabled={!dod.trim()} style={{ flex: 1 }}>
              {t('common.next') || 'Weiter'}
            </Button>
          </div>
        </div>
      )}

      {/* ── Step 2: Current Status (Voice/Text) ── */}
      {step === 2 && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', maxWidth: 400, margin: '0 auto', width: '100%' }}>
          <div style={{ fontSize: 13, color: 'var(--t3)', marginBottom: 8 }}>
            {t('pgs.onboarding.step3Label') || 'Schritt 3 von 5'}
          </div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>
            {t('pgs.onboarding.contextTitle') || 'Wo stehst du gerade?'}
          </h2>
          <p style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 24, lineHeight: 1.5 }}>
            {t('pgs.onboarding.contextHint') || 'Erzaehl, als wuerdest du es einem Freund am Telefon erklaeren.'}
          </p>

          {!inputMode && (
            <div style={{ display: 'flex', gap: 12 }}>
              {hasVoice && (
                <button onClick={() => { setInputMode('voice'); startRecording(); }} style={{
                  flex: 1, padding: '24px 16px', borderRadius: 16, border: '1px solid var(--border)',
                  background: 'var(--surface)', cursor: 'pointer', textAlign: 'center',
                }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🎙️</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>
                    {t('pgs.onboarding.voiceBtn') || 'Sprechen'}
                  </div>
                </button>
              )}
              <button onClick={() => setInputMode('text')} style={{
                flex: 1, padding: '24px 16px', borderRadius: 16, border: '1px solid var(--border)',
                background: 'var(--surface)', cursor: 'pointer', textAlign: 'center',
              }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>📝</div>
                <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>
                  {t('pgs.onboarding.textBtn') || 'Tippen'}
                </div>
              </button>
            </div>
          )}

          {inputMode === 'voice' && (
            <div style={{ textAlign: 'center' }}>
              <button onClick={recording ? stopRecording : startRecording} style={{
                width: 80, height: 80, borderRadius: '50%', border: 'none', cursor: 'pointer',
                background: recording ? 'var(--red)' : 'var(--signal)', color: 'var(--void)',
                fontSize: 32, marginBottom: 16,
                boxShadow: recording ? '0 0 30px rgba(207,95,95,0.4)' : 'none',
              }}>
                {recording ? '⏹' : '🎙'}
              </button>
              <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 12 }}>
                {recording ? 'Aufnahme laeuft...' : 'Fertig'}
              </div>
              {(transcript || context) && (
                <div style={{
                  background: 'var(--surface)', borderRadius: 12, padding: '12px 16px',
                  border: '1px solid var(--border)', marginBottom: 16, textAlign: 'left',
                }}>
                  <div style={{ fontSize: 12, color: 'var(--t1)', lineHeight: 1.5 }}>
                    {context || transcript}
                  </div>
                </div>
              )}
              {context && (
                <Button onClick={() => { setStep(3); runAnalysis(); }} style={{ width: '100%' }}>
                  {t('pgs.onboarding.analyze') || 'Analysieren'}
                </Button>
              )}
            </div>
          )}

          {inputMode === 'text' && (
            <>
              <textarea
                value={context} onChange={e => setContext(e.target.value)}
                placeholder={t('pgs.onboarding.contextPlaceholder') || 'Was hast du, was fehlt, woran haengts?'}
                rows={5} autoFocus
                style={{
                  width: '100%', padding: '14px', borderRadius: 12,
                  border: '1px solid var(--border)', background: 'var(--surface)',
                  color: 'var(--t1)', fontSize: 14, resize: 'vertical', boxSizing: 'border-box',
                  lineHeight: 1.5,
                }}
              />
              <Button onClick={() => { setStep(3); runAnalysis(); }} disabled={!context.trim()} style={{ marginTop: 16, width: '100%' }}>
                {t('pgs.onboarding.analyze') || 'Analysieren'}
              </Button>
            </>
          )}
        </div>
      )}

      {/* ── Step 3: Skip to analysis (auto-redirect for inbox) ── */}
      {step === 3 && !analyzing && !analysis && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📥</div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>
            {t('pgs.onboarding.savedToInbox') || 'In der Inbox gespeichert'}
          </h2>
          <p style={{ fontSize: 12, color: 'var(--t3)', textAlign: 'center', lineHeight: 1.5, marginBottom: 16 }}>
            {t('pgs.onboarding.inboxHint') || 'Wenn du bereit bist, kannst du es jederzeit in Validate oder Build verschieben.'}
          </p>
          <Button onClick={() => {
            setAnalysis({ suggested_gate: 'inbox', gate_reasoning: 'Noch keine DoD', microsteps: [], follow_up_question: null });
            setStep(5);
          }} style={{ width: '100%', maxWidth: 300 }}>
            {t('pgs.onboarding.saveProject') || 'Projekt speichern'}
          </Button>
        </div>
      )}

      {/* ── Step 4: Loading (Claude analyzing) ── */}
      {step === 4 && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16, animation: 'pulse 2s ease-in-out infinite' }}>🧠</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 8 }}>
            {t('pgs.onboarding.analyzing') || 'Claude analysiert dein Projekt...'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--t3)' }}>
            {t('pgs.onboarding.analyzingHint') || 'Gate, Mikroschritte und naechster Schritt werden vorgeschlagen'}
          </div>
        </div>
      )}

      {/* ── Step 5: Confirmation ── */}
      {step === 5 && analysis && (
        <div style={{ flex: 1, maxWidth: 400, margin: '0 auto', width: '100%' }}>
          <div style={{ fontSize: 13, color: 'var(--t3)', marginBottom: 8 }}>
            {t('pgs.onboarding.step5Label') || 'Vorschlag von Claude'}
          </div>
          <h2 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', marginBottom: 16 }}>
            {name}
          </h2>

          {/* Gate */}
          <div style={{
            padding: '14px 16px', borderRadius: 12, marginBottom: 12,
            background: 'color-mix(in srgb, var(--signal) 6%, transparent)',
            border: '1px solid color-mix(in srgb, var(--signal) 15%, transparent)',
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--t3)', letterSpacing: '0.05em', marginBottom: 4 }}>
              GATE
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--signal)' }}>
              {GATE_LABELS[analysis.suggested_gate] || analysis.suggested_gate}
            </div>
            {analysis.gate_reasoning && (
              <div style={{ fontSize: 12, color: 'var(--t2)', marginTop: 4, lineHeight: 1.4 }}>
                {analysis.gate_reasoning}
              </div>
            )}
          </div>

          {/* Microsteps */}
          {analysis.microsteps?.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--t3)', letterSpacing: '0.05em', marginBottom: 8 }}>
                {t('pgs.onboarding.nextSteps') || 'NAECHSTE MIKROSCHRITTE'}
              </div>
              {analysis.microsteps.map((ms, i) => (
                <div key={i} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 12px', borderRadius: 10, marginBottom: 6,
                  background: 'var(--surface)', border: '1px solid var(--border)',
                }}>
                  <span style={{ fontSize: 14, color: 'var(--t3)' }}>☐</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--t1)' }}>{ms.title}</div>
                    <div style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--mono)' }}>
                      {ms.estimated_minutes} min · {ENERGY_LABELS[ms.energy_level] || ms.energy_level}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Follow-up question */}
          {analysis.follow_up_question && (
            <div style={{
              padding: '12px 14px', borderRadius: 12, marginBottom: 12,
              background: 'var(--surface)', border: '1px solid var(--border)',
            }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--blue)', marginBottom: 6 }}>
                ❓ {analysis.follow_up_question}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  value={followUpAnswer} onChange={e => setFollowUpAnswer(e.target.value)}
                  placeholder={t('pgs.onboarding.answerPlaceholder') || 'Antwort...'}
                  style={{
                    flex: 1, padding: '8px 12px', borderRadius: 8,
                    border: '1px solid var(--border)', background: 'var(--deep)',
                    color: 'var(--t1)', fontSize: 12,
                  }}
                />
                <button style={{
                  padding: '8px 12px', borderRadius: 8, border: 'none',
                  background: 'var(--surface)', color: 'var(--t3)', fontSize: 11, cursor: 'pointer',
                }}>
                  {t('common.skip') || 'Skip'}
                </button>
              </div>
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <Button onClick={handleSave} disabled={saving} style={{ flex: 1 }}>
              {saving ? '...' : t('pgs.onboarding.confirm') || 'Uebernehmen & Loslegen'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
