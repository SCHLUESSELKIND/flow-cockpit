import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../core/i18n';
import { useProfile } from '../../core/hooks';
import { analyzeJSON } from '../../core/claude';
import Button from '../../design/Button';
import Card from '../../design/Card';

const PDF_ANALYSIS_PROMPTS = {
  de: `Analysiere den extrahierten Text einer ADHS-Diagnose eines Facharztes. Gib NUR ein JSON-Objekt zurück. Erfinde NICHTS — nur was im Text steht.
{"type":"ADHD-I|ADHD-HI|ADHD-C","severity":"mild|moderate|severe","comorbidities":["..."],"medication":{"name":"...|null","dosage":"...|null","timing":"...|null"},"diagnosis_date":"YYYY-MM-DD|null","key_findings":["..."],"confidence":0.0}`,
  en: `Analyze the extracted text of an ADHD diagnosis from a specialist. Return ONLY a JSON object. Do NOT invent anything — only what is in the text.
{"type":"ADHD-I|ADHD-HI|ADHD-C","severity":"mild|moderate|severe","comorbidities":["..."],"medication":{"name":"...|null","dosage":"...|null","timing":"...|null"},"diagnosis_date":"YYYY-MM-DD|null","key_findings":["..."],"confidence":0.0}`,
  es: `Analiza el texto extraído de un diagnóstico de TDAH de un especialista. Devuelve SOLO un objeto JSON. NO inventes nada — solo lo que está en el texto.
{"type":"ADHD-I|ADHD-HI|ADHD-C","severity":"mild|moderate|severe","comorbidities":["..."],"medication":{"name":"...|null","dosage":"...|null","timing":"...|null"},"diagnosis_date":"YYYY-MM-DD|null","key_findings":["..."],"confidence":0.0}`,
};

export default function PDFUpload() {
  const navigate = useNavigate();
  const { t, lang } = useT();
  const { saveProfile } = useProfile();
  const [status, setStatus] = useState('idle'); // idle, loading, extracting, analyzing, done, error
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== 'application/pdf') {
      setError(t('onboarding.pdfError'));
      return;
    }

    setStatus('loading');
    setError('');

    try {
      // Polyfill Promise.withResolvers for Safari < 17.2 / iOS < 17.2
      if (typeof Promise.withResolvers !== 'function') {
        Promise.withResolvers = function () {
          let resolve, reject;
          const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
          return { promise, resolve, reject };
        };
      }

      // Dynamic import PDF.js to keep bundle small
      setStatus('extracting');
      const pdfjsLib = await import('pdfjs-dist');

      // Load bundled worker URL — pdfjs will try module Worker first,
      // then fall back to fake worker (main-thread import) if unsupported
      const pdfjsWorker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker.default;

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        const items = content?.items || [];
        fullText += items.filter(item => 'str' in item).map(item => item.str).join(' ') + '\n';
      }

      if (fullText.trim().length < 50) {
        setError(t('onboarding.pdfNoText'));
        setStatus('idle');
        return;
      }

      // Send to Claude for analysis
      setStatus('analyzing');
      const pdfPrompt = PDF_ANALYSIS_PROMPTS[lang] || PDF_ANALYSIS_PROMPTS.de;
      const analysis = await analyzeJSON({
        system: pdfPrompt,
        userMessage: fullText.slice(0, 8000), // Limit text size
      });

      // IMMEDIATELY clear the PDF text from memory
      fullText = null;

      setResult(analysis);
      setStatus('done');
    } catch (err) {
      setError(t('onboarding.analysisError') + ': ' + err.message);
      setStatus('error');
    }
  };

  const handleAccept = async () => {
    if (!result) return;

    await saveProfile({
      type: result.type,
      severity: result.severity,
      comorbidities: result.comorbidities,
      medication: result.medication,
      diagnosisSource: 'pdf',
      diagnosisDate: result.diagnosis_date,
      keyFindings: result.key_findings,
      strengths: [],
      config: {},
    });

    navigate('/type-result');
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', padding: 24, maxWidth: 430, margin: '0 auto' }}>
      <button onClick={() => navigate('/onboarding')} style={{ background: 'none', border: 'none', color: 'var(--t3)', fontSize: 13, cursor: 'pointer', marginBottom: 16 }}>
        ← {t('common.back')}
      </button>

      <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.03em', marginBottom: 8 }}>
        {t('onboarding.pdfUploadTitle')}
      </h1>
      <p style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.5, marginBottom: 24 }}>
        {t('onboarding.pdfUploadDesc')}
      </p>

      {status === 'idle' || status === 'error' ? (
        <>
          {error && (
            <div style={{ background: 'var(--red)', color: 'var(--void)', padding: '10px 14px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>
              {error}
            </div>
          )}
          <label style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            padding: 32, border: '2px dashed var(--border)', borderRadius: 12,
            background: 'var(--surface)', cursor: 'pointer', textAlign: 'center',
          }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>📄</div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 4 }}>{t('onboarding.pdfSelect')}</div>
            <div style={{ fontSize: 11, color: 'var(--t3)' }}>{t('onboarding.pdfSubtitle')}</div>
            <input type="file" accept=".pdf" onChange={handleFile} style={{ display: 'none' }} />
          </label>
        </>
      ) : status === 'done' && result ? (
        <>
          <Card accent={result.type === 'ADHD-I' ? 'var(--blue)' : result.type === 'ADHD-HI' ? 'var(--red)' : 'var(--purple)'}>
            <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>{t('onboarding.analysisResult')}</div>
            <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.6 }}>
              <div><strong>{t('onboarding.type')}</strong> {result.type}</div>
              <div><strong>{t('onboarding.severity')}</strong> {result.severity}</div>
              {result.medication?.name && <div><strong>{t('onboarding.medication')}</strong> {result.medication.name} {result.medication.dosage}</div>}
              {result.comorbidities?.length > 0 && <div><strong>{t('onboarding.comorbidities')}</strong> {result.comorbidities.join(', ')}</div>}
              <div style={{ marginTop: 8, fontSize: 11, color: 'var(--t3)' }}>{t('onboarding.confidence')} {Math.round(result.confidence * 100)}%</div>
            </div>
          </Card>
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <Button variant="ghost" onClick={() => { setStatus('idle'); setResult(null); }} style={{ flex: 1 }}>
              {t('onboarding.otherPdf')}
            </Button>
            <Button onClick={handleAccept} style={{ flex: 2 }}>
              {t('onboarding.acceptResult')}
            </Button>
          </div>
        </>
      ) : (
        <div style={{ textAlign: 'center', padding: 48 }}>
          <div style={{ fontSize: 32, marginBottom: 12, animation: 'pulse 1.5s ease-in-out infinite' }}>
            {status === 'extracting' ? '📄' : '🧠'}
          </div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--t1)', marginBottom: 4 }}>
            {status === 'loading' && t('onboarding.pdfLoading')}
            {status === 'extracting' && t('onboarding.extracting')}
            {status === 'analyzing' && t('onboarding.aiAnalyzing')}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)' }}>{t('onboarding.pdfDeletedNote')}</div>
        </div>
      )}

      <Card style={{ marginTop: 24 }}>
        <div style={{ fontSize: 11, color: 'var(--t2)', lineHeight: 1.5 }}>
          🔒 {t('onboarding.pdfPrivacyNote')}
        </div>
      </Card>
    </div>
  );
}
