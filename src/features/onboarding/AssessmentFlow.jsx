import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useT } from '../../core/i18n';
import { useProfile } from '../../core/hooks';
import Button from '../../design/Button';

const ASSESSMENT_STORAGE_KEY = 'fc_assessment_progress';

export default function AssessmentFlow() {
  const navigate = useNavigate();
  const { t } = useT();
  const { saveProfile } = useProfile();

  const MODULES = [
    {
      name: t('assessment.modules.inattention.name'),
      emoji: t('assessment.modules.inattention.emoji'),
      questions: Array.from({ length: 9 }, (_, i) => t(`assessment.modules.inattention.q${i + 1}`)),
    },
    {
      name: t('assessment.modules.hyperactivity.name'),
      emoji: t('assessment.modules.hyperactivity.emoji'),
      questions: Array.from({ length: 9 }, (_, i) => t(`assessment.modules.hyperactivity.q${i + 1}`)),
    },
    {
      name: t('assessment.modules.executive.name'),
      emoji: t('assessment.modules.executive.emoji'),
      questions: Array.from({ length: 10 }, (_, i) => t(`assessment.modules.executive.q${i + 1}`)),
    },
    {
      name: t('assessment.modules.emotional.name'),
      emoji: t('assessment.modules.emotional.emoji'),
      questions: Array.from({ length: 8 }, (_, i) => t(`assessment.modules.emotional.q${i + 1}`)),
    },
    {
      name: t('assessment.modules.entrepreneur.name'),
      emoji: t('assessment.modules.entrepreneur.emoji'),
      questions: Array.from({ length: 9 }, (_, i) => t(`assessment.modules.entrepreneur.q${i + 1}`)),
    },
    {
      name: t('assessment.modules.strengths.name'),
      emoji: t('assessment.modules.strengths.emoji'),
      questions: Array.from({ length: 14 }, (_, i) => t(`assessment.modules.strengths.q${i + 1}`)),
    },
  ];

  const scale = [
    { value: 0, label: t('onboarding.never') },
    { value: 1, label: t('onboarding.rarely') },
    { value: 2, label: t('onboarding.sometimes') },
    { value: 3, label: t('onboarding.often') },
    { value: 4, label: t('onboarding.veryOften') },
  ];
  // Resume from localStorage if available
  const saved = (() => {
    try { return JSON.parse(localStorage.getItem(ASSESSMENT_STORAGE_KEY)); } catch { return null; }
  })();
  const [answers, setAnswers] = useState(saved?.answers || {});
  const [currentModule, setCurrentModule] = useState(saved?.currentModule || 0);
  const [currentQuestion, setCurrentQuestion] = useState(saved?.currentQuestion || 0);
  const [showResume, setShowResume] = useState(!!saved && Object.keys(saved.answers || {}).length > 0);

  // Auto-save progress to localStorage
  useEffect(() => {
    if (Object.keys(answers).length > 0) {
      localStorage.setItem(ASSESSMENT_STORAGE_KEY, JSON.stringify({ answers, currentModule, currentQuestion }));
    }
  }, [answers, currentModule, currentQuestion]);

  const allQuestions = MODULES.flatMap((m, mi) =>
    m.questions.map((q, qi) => ({ module: mi, moduleInfo: m, question: q, key: `${mi}-${qi}` }))
  );

  const flatIndex = allQuestions.findIndex(q => q.module === currentModule && q.key === `${currentModule}-${currentQuestion}`);
  const total = allQuestions.length;
  const progress = Object.keys(answers).length / total;
  const current = allQuestions[flatIndex] || allQuestions[0];

  const handleAnswer = (value) => {
    const newAnswers = { ...answers, [current.key]: value };
    setAnswers(newAnswers);

    // Move to next
    if (flatIndex < total - 1) {
      const next = allQuestions[flatIndex + 1];
      setCurrentModule(next.module);
      setCurrentQuestion(parseInt(next.key.split('-')[1]));
    }
  };

  const handleBack = () => {
    if (flatIndex > 0) {
      const prev = allQuestions[flatIndex - 1];
      setCurrentModule(prev.module);
      setCurrentQuestion(parseInt(prev.key.split('-')[1]));
    }
  };

  const calculateType = () => {
    let inattentiveScore = 0;
    let hyperactiveScore = 0;

    // Module 0 = Inattentive, Module 1 = Hyperactive
    for (const [key, value] of Object.entries(answers)) {
      const [mod] = key.split('-').map(Number);
      if (mod === 0) inattentiveScore += value;
      if (mod === 1) hyperactiveScore += value;
    }

    const iMax = MODULES[0].questions.length * 4;
    const hMax = MODULES[1].questions.length * 4;
    const iPct = inattentiveScore / iMax;
    const hPct = hyperactiveScore / hMax;

    if (iPct > 0.5 && hPct > 0.5) return 'ADHD-C';
    if (hPct > iPct) return 'ADHD-HI';
    return 'ADHD-I';
  };

  const calculateStrengths = () => {
    const strengthModule = MODULES[5];
    const strengths = [];
    strengthModule.questions.forEach((q, i) => {
      const val = answers[`5-${i}`];
      if (val >= 3) strengths.push(q);
    });
    return strengths.slice(0, 5);
  };

  const calculateSeverity = () => {
    const coreScores = [];
    for (let m = 0; m < 2; m++) {
      let total = 0;
      MODULES[m].questions.forEach((_, i) => { total += answers[`${m}-${i}`] || 0; });
      coreScores.push(total / (MODULES[m].questions.length * 4));
    }
    const avg = Math.max(...coreScores);
    if (avg > 0.7) return 'severe';
    if (avg > 0.45) return 'moderate';
    return 'mild';
  };

  const handleFinish = async () => {
    const type = calculateType();
    const strengths = calculateStrengths();
    const severity = calculateSeverity();

    await saveProfile({
      type,
      severity,
      strengths,
      diagnosisSource: 'assessment',
      assessmentAnswers: answers,
      config: {},
    });

    localStorage.removeItem(ASSESSMENT_STORAGE_KEY);
    navigate('/type-result');
  };

  const isComplete = Object.keys(answers).length >= total;

  // Resume prompt
  if (showResume) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--void)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <div style={{ textAlign: 'center', maxWidth: 320 }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: 'var(--t1)', marginBottom: 8 }}>{t('assessment.resumeTitle')}</h2>
          <div style={{ fontSize: 13, color: 'var(--t2)', marginBottom: 20, lineHeight: 1.5 }}>
            {t('assessment.resumeDesc', { count: Object.keys(answers).length, total: allQuestions.length })}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="ghost" onClick={() => { setAnswers({}); setCurrentModule(0); setCurrentQuestion(0); localStorage.removeItem(ASSESSMENT_STORAGE_KEY); setShowResume(false); }} style={{ flex: 1 }}>
              {t('assessment.startOver')}
            </Button>
            <Button onClick={() => setShowResume(false)} style={{ flex: 1 }}>
              {t('assessment.continueWhere')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--void)', padding: '16px', maxWidth: 430, margin: '0 auto' }}>
      {/* Back to onboarding */}
      <button
        onClick={() => navigate('/onboarding')}
        style={{
          background: 'none', border: 'none', cursor: 'pointer', padding: '0 0 12px',
          fontSize: 13, color: 'var(--t3)', textDecoration: 'none',
        }}
      >
        ← {t('common.back')}
      </button>

      {/* Progress bar */}
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            {current.moduleInfo.emoji} {current.moduleInfo.name}
          </span>
          <span style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--mono)' }}>
            {Object.keys(answers).length}/{total}
          </span>
        </div>
        <div style={{ height: 4, background: 'var(--border)', borderRadius: 2, overflow: 'hidden' }}>
          <div style={{ height: '100%', background: 'var(--signal)', borderRadius: 2, width: `${progress * 100}%`, transition: 'width 0.3s' }} />
        </div>
      </div>

      {/* Question */}
      <div style={{ background: 'var(--surface)', borderRadius: 12, padding: '24px 16px', border: '1px solid var(--border)', marginBottom: 16, minHeight: 120 }}>
        <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--t1)', lineHeight: 1.5, letterSpacing: '-0.01em' }}>
          {current.question}
        </div>
      </div>

      {/* Scale buttons */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
        {scale.map(s => (
          <button
            key={s.value}
            onClick={() => handleAnswer(s.value)}
            style={{
              padding: '14px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
              background: answers[current.key] === s.value ? 'var(--signal)' : 'var(--surface)',
              color: answers[current.key] === s.value ? 'var(--void)' : 'var(--t1)',
              fontSize: 14, fontWeight: 600, textAlign: 'left',
              borderWidth: 1, borderStyle: 'solid',
              borderColor: answers[current.key] === s.value ? 'var(--signal)' : 'var(--border)',
              minHeight: 44,
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Navigation */}
      <div style={{ display: 'flex', gap: 8 }}>
        {flatIndex > 0 && (
          <Button variant="ghost" onClick={handleBack} style={{ flex: 1 }}>
            {t('common.back')}
          </Button>
        )}
        {isComplete && (
          <Button onClick={handleFinish} style={{ flex: 2 }}>
            {t('onboarding.evaluateNow')}
          </Button>
        )}
      </div>
    </div>
  );
}
