import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDB, useSubscription } from '../../core/hooks';
import { useStore } from '../../core/store';
import { useT } from '../../core/i18n';
import { getTypeConfig } from '../../utils/typeConfig';
import { todayKey } from '../../utils/formatters';
import { calculateDailyScore } from '../../utils/scoring';
import NowBlock from './NowBlock';
import TimelinePreview from './TimelinePreview';
import ScoreRing from './ScoreRing';
import StreakFlame from './StreakFlame';
import CoachNudge from './CoachNudge';
import MorningCheckin from '../checkin/MorningCheckin';
import PaywallGate from '../auth/PaywallGate';
import Card from '../../design/Card';
import Button from '../../design/Button';
import Milestones from './Milestones';
import FeedbackPrompt from '../../design/FeedbackPrompt';
import WelcomeBack from './WelcomeBack';
import StaleBlockNudge from './StaleBlockNudge';
import InsightsLayer from '../checkin/InsightsLayer';
import CockpitBrain from './CockpitBrain';
import { getPgsDashboardSummary, isWeeklyReviewDue } from '../../core/crossFeatures';
import { recordDailyProgress } from '../../core/progressTracking';

export default function DashboardPage() {
  const { t } = useT();
  const profile = useStore(s => s.profile);
  const todayCheckin = useStore(s => s.todayCheckin);
  const isTrialing = useStore(s => s.isTrialing)();
  const trialDaysLeft = useStore(s => s.trialDaysLeft)();
  const { isPro } = useSubscription();
  const cryptoReady = useStore(s => s.cryptoReady);
  const config = getTypeConfig(profile?.type);
  const [view, setView] = useState('now'); // now, today, week
  const [showCheckin, setShowCheckin] = useState(false);
  const [welcomeBackDismissed, setWelcomeBackDismissed] = useState(false);
  const [pgsSummary, setPgsSummary] = useState(null);
  const [reviewDue, setReviewDue] = useState(false);

  // Load PGS cross-feature data
  useEffect(() => {
    getPgsDashboardSummary().then(setPgsSummary);
    isWeeklyReviewDue().then(setReviewDue);
  }, []);

  const { items: blocks } = useDB('blocks');
  const { items: checkIns } = useDB('check_ins');
  const { items: streaks, refresh: refreshStreaks } = useDB('streaks');

  // Persist today's streak + daily score (populates streaks/daily_scores the UI reads).
  // todayCheckin is included so a just-saved check-in re-triggers the write immediately
  // (each useDB instance is independent, so the dashboard's checkIns won't refresh on its own).
  useEffect(() => {
    if (!cryptoReady) return;
    recordDailyProgress(profile?.type).then(() => refreshStreaks());
  }, [cryptoReady, blocks, checkIns, todayCheckin, profile?.type, refreshStreaks]);

  const today = todayKey();
  const todayBlocks = useMemo(() => blocks.filter(b => b.date === today), [blocks, today]);
  const todayDone = todayBlocks.filter(b => b.status === 'done').length;
  const activeBlock = todayBlocks.find(b => b.status === 'active');
  const hasCheckedIn = checkIns.some(c => c.date === today) || todayCheckin;
  const streak = streaks[0] || { current: 0, longest: 0 };

  // Welcome Back: show if last activity > 7 days ago
  const showWelcomeBack = useMemo(() => {
    if (welcomeBackDismissed) return false;
    if (!streak.last_active_date) return false;
    const last = new Date(streak.last_active_date);
    last.setHours(0, 0, 0, 0);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((now - last) / (1000 * 60 * 60 * 24)) >= 7;
  }, [streak, welcomeBackDismissed]);

  const score = calculateDailyScore({
    blocks_done: todayDone,
    blocks_total: todayBlocks.length,
    blocks: todayBlocks,
    revenue_tasks: 0,
    energy_avg: todayCheckin?.energy || 3,
    checkin_done: hasCheckedIn,
    profileType: profile?.type,
  });

  const views = ['now', 'today', 'week'];
  const viewLabels = { now: t('dashboard.now'), today: t('dashboard.today'), week: t('dashboard.week') };

  if (showWelcomeBack) {
    return <WelcomeBack onDismiss={() => setWelcomeBackDismissed(true)} />;
  }

  return (
    <div style={{ padding: '16px 12px' }}>
      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        marginBottom: 14, padding: '14px 16px', borderRadius: 14,
        background: `linear-gradient(135deg, ${config.color}0C 0%, transparent 60%)`,
        border: `1px solid ${config.color}15`,
      }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 800, color: config.color, letterSpacing: '0.1em', textTransform: 'uppercase', fontFamily: 'var(--mono)' }}>
            FLOW COCKPIT
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em' }}>
            {t('nav.dashboard')}
          </h1>
          <div style={{ fontSize: 11, color: 'var(--t3)', marginTop: 2 }}>
            {t(config.cockpitLabel).replace('{mode}', 'Flow').substring(0, 50)}
          </div>
        </div>
        <div style={{
          width: 44, height: 44, borderRadius: '50%',
          background: `radial-gradient(circle, ${config.color}18 0%, transparent 70%)`,
          border: `1.5px solid ${config.color}30`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: 22 }}>{config.emoji}</span>
        </div>
      </div>

      {/* Trial banner */}
      {isTrialing && (
        <Card style={{
          marginBottom: 10, padding: '10px 14px',
          border: `1px solid ${trialDaysLeft <= 3 ? 'rgba(239,68,68,0.3)' : 'var(--signal)22'}`,
          background: trialDaysLeft <= 3 ? 'rgba(239,68,68,0.06)' : 'rgba(212,162,74,0.06)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{
              fontSize: 12, fontWeight: 600,
              color: trialDaysLeft <= 3 ? '#ef4444' : 'var(--signal)',
            }}>
              {t('dashboard.trialBanner', { days: trialDaysLeft })}
            </div>
            <Link to="/more" style={{
              fontSize: 11, fontWeight: 700, color: 'var(--signal)',
              textDecoration: 'none', whiteSpace: 'nowrap',
            }}>
              {t('paywall.upgrade')}
            </Link>
          </div>
        </Card>
      )}

      {/* Strengths reminder */}
      {profile?.strengths?.length > 0 && view === 'now' && (
        <div style={{
          display: 'flex', gap: 6, padding: '8px 12px', marginBottom: 10,
          background: `${config.color}08`, borderRadius: 10,
          border: `1px solid ${config.color}12`, overflowX: 'auto',
        }}>
          <span style={{ fontSize: 10, fontWeight: 700, color: config.color, whiteSpace: 'nowrap', alignSelf: 'center' }}>
            {t('dashboard.yourStrengths')}
          </span>
          {profile.strengths.slice(0, 3).map((s, i) => (
            <span key={i} style={{
              fontSize: 10, padding: '3px 8px', borderRadius: 12,
              background: `${config.color}12`, color: config.color,
              fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0,
            }}>{s.length > 30 ? s.slice(0, 30) + '…' : s}</span>
          ))}
        </div>
      )}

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

      {/* Morning check-in prompt */}
      {!hasCheckedIn && view === 'now' && (
        <Card accent="var(--signal)" onClick={() => setShowCheckin(true)} style={{ cursor: 'pointer' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 24 }}>☀️</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--signal)' }}>{t('dashboard.morningCheckin')}</div>
              <div style={{ fontSize: 11, color: 'var(--t2)' }}>{t('dashboard.checkinPrompt')}</div>
            </div>
          </div>
        </Card>
      )}

      {/* JETZT View */}
      {view === 'now' && (
        <>
          <NowBlock block={activeBlock} todayBlocks={todayBlocks} />
          <TimelinePreview blocks={todayBlocks} />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
            <ScoreRing score={score} />
            <StreakFlame streak={streak} />
          </div>

          <Milestones />
          <InsightsLayer />

          {/* PGS Projects Summary */}
          {pgsSummary && pgsSummary.buildCount > 0 && (
            <Card style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em' }}>PROJECTS</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--t1)', marginTop: 2 }}>
                    {pgsSummary.primaryName ? `🎯 ${pgsSummary.primaryName}` : `${pgsSummary.buildCount} in BUILD`}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 16, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--signal)' }}>
                    {pgsSummary.buildCount}/5
                  </div>
                  {pgsSummary.staleCount > 0 && (
                    <div style={{ fontSize: 10, color: 'var(--red)' }}>
                      {pgsSummary.staleCount} stale
                    </div>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Weekly Review Trigger (Sunday evening) */}
          {reviewDue && (
            <Card accent="var(--purple)" style={{ marginBottom: 10, cursor: 'pointer', background: 'color-mix(in srgb, var(--purple) 4%, transparent)' }} onClick={() => window.location.href = '/app/projects'}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 20 }}>🪞</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--purple)' }}>Weekly Review</div>
                  <div style={{ fontSize: 11, color: 'var(--t2)' }}>Sonntagabend — Zeit fuer deinen Rueckspiegel</div>
                </div>
              </div>
            </Card>
          )}

          <CoachNudge profile={profile} todayBlocks={todayBlocks} hasCheckedIn={hasCheckedIn} onCheckinClick={() => setShowCheckin(true)} />
          <StaleBlockNudge />
          <FeedbackPrompt />
        </>
      )}

      {/* HEUTE View */}
      {view === 'today' && (
        <PaywallGate feature="Dashboard Details">
          <Card>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 8 }}>{t('dashboard.overview')}</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, textAlign: 'center' }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)' }}>{todayDone}</div>
                <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.done')}</div>
              </div>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)' }}>{todayBlocks.length - todayDone}</div>
                <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.open')}</div>
              </div>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--signal)' }}>{score}%</div>
                <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.score')}</div>
              </div>
            </div>
          </Card>

          {/* Block breakdown by status */}
          {todayBlocks.length > 0 && (
            <Card style={{ marginTop: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--t2)', marginBottom: 10 }}>{t('dashboard.blockBreakdown')}</div>
              {todayBlocks.map(block => (
                <div key={block.id} style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '8px 0',
                  borderBottom: '1px solid var(--border)',
                }}>
                  <div style={{
                    width: 3, height: 20, borderRadius: 2, flexShrink: 0,
                    background: block.status === 'done' ? 'var(--green)' : block.status === 'active' ? 'var(--signal)' : block.status === 'skipped' ? 'var(--red)' : 'var(--border)',
                  }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--t1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{block.title}</div>
                    <div style={{ fontSize: 10, color: 'var(--t3)', fontFamily: 'var(--mono)' }}>
                      {block.estimated_min || '?'} min
                      {block.actual_min ? ` → ${block.actual_min} min` : ''}
                    </div>
                  </div>
                  <div style={{
                    fontSize: 9, fontWeight: 700, fontFamily: 'var(--mono)',
                    padding: '2px 6px', borderRadius: 4,
                    background: block.status === 'done' ? 'rgba(107,191,123,0.12)' : block.status === 'active' ? 'rgba(212,162,74,0.12)' : 'rgba(85,89,84,0.12)',
                    color: block.status === 'done' ? 'var(--green)' : block.status === 'active' ? 'var(--signal)' : 'var(--t3)',
                  }}>
                    {t(`blocks.status.${block.status === 'skipped' ? 'skipped' : block.status}`).toUpperCase()}
                  </div>
                </div>
              ))}
            </Card>
          )}

          <div style={{ marginTop: 8 }}>
            <ScoreRing score={score} large />
          </div>

          {/* Energy from check-in */}
          {hasCheckedIn && todayCheckin?.energy && (
            <Card style={{ marginTop: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 20 }}>⚡</span>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--t1)' }}>{t('dashboard.energyToday')}</div>
                  <div style={{ display: 'flex', gap: 3, marginTop: 4 }}>
                    {[1, 2, 3, 4, 5].map(i => (
                      <div key={i} style={{
                        width: 28, height: 6, borderRadius: 3,
                        background: i <= todayCheckin.energy ? 'var(--signal)' : 'var(--border)',
                        transition: 'background 0.2s',
                      }} />
                    ))}
                  </div>
                </div>
                <div style={{ marginLeft: 'auto', fontSize: 18, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--signal)' }}>
                  {todayCheckin.energy}/5
                </div>
              </div>
            </Card>
          )}
        </PaywallGate>
      )}

      {/* WOCHE View */}
      {view === 'week' && (
        <PaywallGate feature={t('dashboard.weeklyAnalysis')}>
          <CockpitBrain />
          {/* Weekly block chart */}
          <Card style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--t2)', marginBottom: 12 }}>{t('dashboard.weeklyBlocks')}</div>
            <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 80 }}>
              {(() => {
                const days = [];
                const dayLabels = [t('common.mon') || 'Mo', t('common.tue') || 'Tu', t('common.wed') || 'We', t('common.thu') || 'Th', t('common.fri') || 'Fr', t('common.sat') || 'Sa', t('common.sun') || 'Su'];
                const now = new Date();
                const dayOfWeek = (now.getDay() + 6) % 7;
                for (let i = 0; i < 7; i++) {
                  const d = new Date(now);
                  d.setDate(d.getDate() - dayOfWeek + i);
                  const key = d.toISOString().slice(0, 10);
                  const dayBlocks = blocks.filter(b => b.date === key);
                  const dayDone = dayBlocks.filter(b => b.status === 'done').length;
                  const isToday = key === today;
                  days.push({ label: dayLabels[i], done: dayDone, total: dayBlocks.length, isToday });
                }
                const maxBlocks = Math.max(1, ...days.map(d => d.total));
                return days.map((d, i) => (
                  <div key={i} style={{ flex: 1, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                    <div style={{
                      width: '100%', maxWidth: 24, borderRadius: 4,
                      height: `${Math.max(4, (d.total / maxBlocks) * 60)}px`,
                      background: d.done === d.total && d.total > 0 ? 'var(--green)' : d.done > 0 ? 'var(--signal)' : 'var(--border)',
                      opacity: d.isToday ? 1 : 0.7,
                      transition: 'height 0.3s',
                    }} />
                    <div style={{
                      fontSize: 9, fontFamily: 'var(--mono)', marginTop: 4,
                      color: d.isToday ? 'var(--signal)' : 'var(--t3)',
                      fontWeight: d.isToday ? 700 : 400,
                    }}>{d.label}</div>
                  </div>
                ));
              })()}
            </div>
          </Card>

          {/* Weekly stats */}
          <Card style={{ marginTop: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, textAlign: 'center' }}>
              {(() => {
                const now = new Date();
                const dayOfWeek = (now.getDay() + 6) % 7;
                let weekDone = 0, weekTotal = 0, weekMinutes = 0;
                for (let i = 0; i < 7; i++) {
                  const d = new Date(now);
                  d.setDate(d.getDate() - dayOfWeek + i);
                  const key = d.toISOString().slice(0, 10);
                  const dayBlocks = blocks.filter(b => b.date === key);
                  weekTotal += dayBlocks.length;
                  const doneBlocks = dayBlocks.filter(b => b.status === 'done');
                  weekDone += doneBlocks.length;
                  weekMinutes += doneBlocks.reduce((s, b) => s + (b.actual_min || b.estimated_min || 0), 0);
                }
                const weekHours = Math.round(weekMinutes / 60 * 10) / 10;
                const weekRate = weekTotal > 0 ? Math.round((weekDone / weekTotal) * 100) : 0;
                return (
                  <>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--t1)' }}>{weekDone}</div>
                      <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.blocksCompleted')}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: 'var(--signal)' }}>{weekHours}h</div>
                      <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.deepWork')}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: weekRate >= 70 ? 'var(--green)' : 'var(--t1)' }}>{weekRate}%</div>
                      <div style={{ fontSize: 10, color: 'var(--t3)' }}>{t('dashboard.completionRate')}</div>
                    </div>
                  </>
                );
              })()}
            </div>
          </Card>
        </PaywallGate>
      )}

      <MorningCheckin open={showCheckin} onClose={() => setShowCheckin(false)} />
    </div>
  );
}
