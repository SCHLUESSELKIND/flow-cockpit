import { useState, useRef, useEffect } from 'react';
import { useT } from '../../core/i18n';
import { analyzeJSON } from '../../core/claude';
import { dbGetAll } from '../../core/db';
import Button from '../../design/Button';

const BRAIN_DUMP_PROMPTS = {
  de: `Analysiere diese Voice-Transkription eines ADHS-Solopreneurs. Gib NUR ein JSON-Objekt zurück, keine Erklärung.
{"summary":"1-Satz Zusammenfassung","category":"idea|task|thought|frustration|question|inspiration","sentiment":"positive|neutral|negative|urgent","priority":"eilt|wichtig|delegieren|parking_lot","extracted_tasks":[{"title":"..."}],"coaching_trigger":false,"coaching_reason":"rsd|overwhelm|stuck|null"}`,
  en: `Analyze this voice transcript from an ADHD solopreneur. Return ONLY a JSON object, no explanation.
{"summary":"1-sentence summary","category":"idea|task|thought|frustration|question|inspiration","sentiment":"positive|neutral|negative|urgent","priority":"urgent|important|delegate|parking_lot","extracted_tasks":[{"title":"..."}],"coaching_trigger":false,"coaching_reason":"rsd|overwhelm|stuck|null"}`,
  es: `Analiza esta transcripción de voz de un soloemprendedor con TDAH. Devuelve SOLO un objeto JSON, sin explicación.
{"summary":"resumen de 1 frase","category":"idea|task|thought|frustration|question|inspiration","sentiment":"positive|neutral|negative|urgent","priority":"urgente|importante|delegar|parking_lot","extracted_tasks":[{"title":"..."}],"coaching_trigger":false,"coaching_reason":"rsd|overwhelm|stuck|null"}`,
};

const LANG_MAP = { de: 'de-DE', en: 'en-US', es: 'es-ES' };

export default function VoiceCapture({ onResult, onClose }) {
  const { t, lang } = useT();
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [status, setStatus] = useState('idle'); // idle, recording, processing, error
  const [textInput, setTextInput] = useState('');
  const recognitionRef = useRef(null);
  const silenceTimerRef = useRef(null);

  const hasVoice = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;

  const startRecording = () => {
    const SpeechRecognition = window.webkitSpeechRecognition || window.SpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = LANG_MAP[lang] || 'de-DE';
    recognition.continuous = true;
    recognition.interimResults = true;

    let finalTranscript = '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + ' ';
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      setTranscript(finalTranscript + interim);

      // Reset silence timer
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        recognition.stop();
      }, 3000);
    };

    recognition.onend = () => {
      setRecording(false);
      if (finalTranscript.trim()) {
        processTranscript(finalTranscript.trim());
      }
    };

    recognition.onerror = (event) => {
      setRecording(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setStatus('error');
      } else if (event.error === 'network') {
        setStatus('network-error');
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setStatus('error');
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    setRecording(true);
    setStatus('recording');
  };

  const stopRecording = () => {
    clearTimeout(silenceTimerRef.current);
    recognitionRef.current?.stop();
    setRecording(false);
  };

  const processTranscript = async (text) => {
    setStatus('processing');
    try {
      const projects = (await dbGetAll('pgs_projects')).filter(p => p.gate !== 'killed');
      const projectNames = projects?.map(p => p.name).join(', ') || '-';
      const prompt = BRAIN_DUMP_PROMPTS[lang] || BRAIN_DUMP_PROMPTS.de;

      const result = await analyzeJSON({
        system: prompt,
        userMessage: `Projects: ${projectNames}\n\nTranscript:\n${text}`,
      });

      onResult({
        transcript: text,
        summary: result.summary,
        category: result.category,
        sentiment: result.sentiment,
        priority: result.priority,
        tasks: result.extracted_tasks || [],
      });
    } catch {
      // Fallback: save without AI processing
      onResult({
        transcript: text,
        summary: text.slice(0, 100),
        category: 'thought',
        sentiment: 'neutral',
        priority: 'parking_lot',
        tasks: [],
      });
    }
  };

  const handleTextSubmit = () => {
    if (!textInput.trim()) return;
    processTranscript(textInput.trim());
  };

  useEffect(() => {
    return () => {
      clearTimeout(silenceTimerRef.current);
      recognitionRef.current?.stop();
    };
  }, []);

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 3000,
      background: 'rgba(0,0,0,0.8)', display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', padding: 24,
    }}>
      <button onClick={onClose} aria-label={t('common.close')} style={{
        position: 'absolute', top: 16, right: 16,
        background: 'none', border: 'none', color: 'var(--t3)', fontSize: 24, cursor: 'pointer',
      }}>×</button>

      {status === 'processing' ? (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🧠</div>
          <div style={{ fontSize: 14, color: 'var(--t1)', fontWeight: 600 }}>{t('brainDump.processing')}</div>
        </div>
      ) : (
        <>
          <div style={{ fontSize: 48, marginBottom: 16 }}>
            {recording ? '🔴' : '🎙'}
          </div>

          {(status === 'error' || status === 'network-error') && (
            <div style={{
              background: 'rgba(207,95,95,0.12)', border: '1px solid rgba(207,95,95,0.25)',
              borderRadius: 10, padding: '10px 14px', marginBottom: 16, maxWidth: 320,
            }}>
              <div style={{ fontSize: 12, color: 'var(--red)', fontWeight: 600 }}>
                {status === 'network-error' ? t('brainDump.networkError') : t('brainDump.micBlocked')}
              </div>
            </div>
          )}

          {hasVoice ? (
            <>
              <button
                onClick={recording ? stopRecording : startRecording}
                style={{
                  width: 80, height: 80, borderRadius: '50%', border: 'none', cursor: 'pointer',
                  background: recording ? 'var(--red)' : 'var(--signal)',
                  color: 'var(--void)',
                  fontSize: 32, marginBottom: 16,
                  boxShadow: recording ? '0 0 30px rgba(207, 95, 95, 0.4)' : '0 0 20px rgba(212, 162, 74, 0.3)',
                }}
              >
                {recording ? '⏹' : '🎙'}
              </button>
              <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 16 }}>
                {recording ? t('brainDump.recordingHint') : t('brainDump.tapToStart')}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 16 }}>
              {t('brainDump.voiceUnavailable')}
            </div>
          )}

          {transcript && (
            <div style={{
              background: 'var(--surface)', borderRadius: 12, padding: '12px 16px',
              maxWidth: 320, width: '100%', marginBottom: 16,
              border: '1px solid var(--border)',
            }}>
              <div style={{ fontSize: 12, color: 'var(--t1)', lineHeight: 1.5 }}>{transcript}</div>
            </div>
          )}

          <div style={{ width: '100%', maxWidth: 320 }}>
            <div style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 6, textAlign: 'center' }}>{t('brainDump.orTextInput')}</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input value={textInput} onChange={e => setTextInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleTextSubmit()}
                placeholder={t('brainDump.textPlaceholder')}
                style={{
                  flex: 1, padding: '12px 14px', borderRadius: 8,
                  border: '1px solid var(--border)', background: 'var(--surface)',
                  color: 'var(--t1)', fontSize: 13,
                }}
              />
              <button onClick={handleTextSubmit} disabled={!textInput.trim()} aria-label={t('aria.send')} style={{
                padding: '12px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                background: 'var(--signal)', color: 'var(--void)', fontWeight: 700,
              }}>↑</button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
