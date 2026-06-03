import { useEffect, useMemo, useState } from 'react';
import { useT } from '../../core/i18n';
import { useDB } from '../../core/hooks';
import Card from '../../design/Card';
import {
  SEED_SETUPS, DOMAINS, LEVELS, STATES, FRICTIONS,
  shouldSuggestShrink, recoverySummary,
} from './setups';
import { dailyDesign } from '../../design/daily';

const DAY_LABEL = { de: 'Heute in', en: 'Today in', es: 'Hoy en' };

const today = () => new Date().toISOString().slice(0, 10);

// Time-of-day picks which seed setup is "sinnvoll jetzt" — no decision burden on the user.
function suggestSetup(setups) {
  if (!setups.length) return null;
  const h = new Date().getHours();
  const wantDomain = h < 11 ? 'business' : h >= 19 ? 'private' : 'body';
  return setups.find(s => s.active && s.domain === wantDomain) || setups.find(s => s.active) || setups[0];
}

export default function NowPage() {
  const { t, lang } = useT();
  const design = dailyDesign();
  const { items: setups, loading: ls, add: addSetup, update: updateSetup, refresh: refreshSetups } = useDB('ps_setups');
  const { items: sessions, add: addSession } = useDB('ps_sessions');

  const [state, setState] = useState(null);      // selected state id, or null = skipped
  const [showFriction, setShowFriction] = useState(false);
  const [shrunk, setShrunk] = useState(false);    // forced to minimum after a reset
  const [toast, setToast] = useState(null);

  // Seed the three starter setups once.
  useEffect(() => {
    if (ls) return;
    if (setups.length === 0) {
      (async () => {
        for (let i = 0; i < SEED_SETUPS.length; i++) {
          await addSetup({
            ...SEED_SETUPS[i],
            active: 1,
            sort_order: i,
            missed_streak: 0,
            created_at: new Date().toISOString(),
          });
        }
        refreshSetups();
      })();
    }
  }, [ls, setups.length]); // eslint-disable-line

  const setup = useMemo(() => suggestSetup(setups), [setups]);
  const recovery = useMemo(() => recoverySummary(sessions), [sessions]);
  const suggestShrink = setup ? shouldSuggestShrink(setup, sessions) : false;

  if (ls || !setup) {
    return <div style={{ padding: 24, color: 'var(--t2)', fontSize: 14 }}>{t('common.loading') || 'Laden…'}</div>;
  }

  const dColor = DOMAINS[setup.domain]?.color || 'var(--signal)';
  const flash = (msg) => { setToast(msg); setTimeout(() => setToast(null), 2200); };

  async function start(level) {
    await addSession({
      setup_id: setup.id, date: today(), level,
      state: state || 'skip', friction: null, outcome: level === 'minimum' ? 'started' : 'started',
      created_at: new Date().toISOString(),
    });
    // A start resets the missed-streak — momentum, not perfection.
    if (setup.missed_streak) await updateSetup({ ...setup, missed_streak: 0 });
    flash(level === 'minimum' ? t('progress.counts') : t('progress.online', { name: t(`progress.setups.${setup.key}.name`) }));
  }

  async function reset(friction) {
    await addSession({
      setup_id: setup.id, date: today(), level: null,
      state: state || 'skip', friction, outcome: 'reset',
      created_at: new Date().toISOString(),
    });
    await updateSetup({ ...setup, missed_streak: (setup.missed_streak || 0) + 1 });
    setShowFriction(false);
    setShrunk(true); // collapse to the minimum action — "Du darfst danach stoppen."
    flash(t('progress.shrinkDone'));
  }

  const levelMinutes = setup.levels;
  const showLevels = shrunk ? ['minimum'] : LEVELS;

  return (
    <div style={{ padding: '16px 12px', position: 'relative' }}>
      {/* Header */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--t3)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          {t('progress.label')}
        </div>
        <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--t1)', letterSpacing: '-0.02em', margin: 0 }}>
          {t('progress.now')}
        </h1>
        <div style={{ marginTop: 6, lineHeight: 1.4 }}>
          <span style={{ fontFamily: 'var(--mono)', fontSize: 11, fontWeight: 600, letterSpacing: '0.04em', color: 'var(--signal)' }}>
            {(DAY_LABEL[lang] || DAY_LABEL.de) + ' ' + (design.name[lang] || design.name.de)}
          </span>
          <span style={{ fontSize: 13, color: 'var(--t2)', marginLeft: 8 }}>
            {design.tagline[lang] || design.tagline.de}
          </span>
        </div>
      </div>

      {/* Mechanical start — the biggest, lowest-friction path. Skips the state question. */}
      <button
        className="fc-breathe-cta"
        onClick={() => { setState(null); start(shrunk ? 'minimum' : 'standard'); }}
        style={{
          width: '100%', minHeight: 56, border: 'none', borderRadius: 12,
          background: 'var(--signal)', color: 'var(--void)', fontSize: 16, fontWeight: 800,
          cursor: 'pointer', marginBottom: 16, boxShadow: '0 4px 20px rgba(212,162,74,0.3)',
        }}
      >
        {t('progress.justStart')}
      </button>

      {/* Optional state check-in — 3 states, skippable by ignoring it. */}
      <div style={{ fontSize: 12, color: 'var(--t3)', marginBottom: 8 }}>{t('progress.stateQuestion')}</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
        {STATES.map(s => {
          const on = state === s.id;
          return (
            <button
              key={s.id}
              onClick={() => setState(on ? null : s.id)}
              aria-pressed={on}
              style={{
                flex: 1, minHeight: 44, borderRadius: 10, cursor: 'pointer',
                border: `1px solid ${on ? s.color : 'var(--border)'}`,
                background: on ? `color-mix(in srgb, ${s.color} 14%, transparent)` : 'transparent',
                color: on ? s.color : 'var(--t2)', fontSize: 13, fontWeight: 600,
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
              }}
            >
              <span style={{ fontSize: 16 }}>{s.icon}</span>
              {t(`progress.states.${s.id}`)}
            </button>
          );
        })}
      </div>

      {/* Suggested setup */}
      <Card accent={dColor} style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <span style={{ fontSize: 22 }}>{setup.icon}</span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--t1)' }}>
              {t(`progress.setups.${setup.key}.name`)}
            </div>
            <div style={{ fontSize: 11, color: 'var(--t3)' }}>
              {t('progress.when')}: {t(`progress.triggers.${setup.trigger}`)}
            </div>
          </div>
        </div>

        {suggestShrink && !shrunk && (
          <div style={{
            fontSize: 12, color: 'var(--signal)', background: 'color-mix(in srgb, var(--signal) 10%, transparent)',
            borderRadius: 8, padding: '8px 10px', marginBottom: 10, lineHeight: 1.4,
          }}>
            {t('progress.shrinkHint')}
          </div>
        )}

        {/* Min / Standard / Power */}
        <div style={{ display: 'flex', gap: 8 }}>
          {showLevels.map(lvl => {
            const m = levelMinutes[lvl];
            return (
              <button
                key={lvl}
                onClick={() => start(lvl)}
                style={{
                  flex: 1, minHeight: 52, borderRadius: 10, cursor: 'pointer',
                  border: `1px solid ${lvl === 'minimum' ? dColor : 'var(--border)'}`,
                  background: lvl === 'minimum' ? `color-mix(in srgb, ${dColor} 16%, transparent)` : 'var(--deep)',
                  color: 'var(--t1)', fontSize: 13, fontWeight: 700,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1,
                }}
              >
                <span>{t(`progress.levels.${lvl}`)}</span>
                <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--t3)' }}>
                  {m === 0 ? t('progress.oneMove') : `${m} min`}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Reset / shrink — never shame, always a smaller door. */}
      {!showFriction ? (
        <button
          onClick={() => setShowFriction(true)}
          style={{
            width: '100%', minHeight: 44, borderRadius: 10, cursor: 'pointer',
            border: '1px solid var(--border)', background: 'transparent', color: 'var(--t2)',
            fontSize: 13, fontWeight: 600,
          }}
        >
          {t('progress.tooBig')}
        </button>
      ) : (
        <Card style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--t1)', marginBottom: 4 }}>
            {t('progress.frictionQuestion')}
          </div>
          <div style={{ fontSize: 11, color: 'var(--t3)', marginBottom: 10 }}>
            {t('progress.frictionHint')}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {FRICTIONS.map(f => (
              <button
                key={f}
                onClick={() => reset(f)}
                style={{
                  borderRadius: 16, padding: '7px 13px', cursor: 'pointer',
                  border: '1px solid var(--border)', background: 'var(--deep)',
                  color: 'var(--t2)', fontSize: 12, fontWeight: 600,
                }}
              >
                {t(`progress.frictions.${f}`)}
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Recovery — comebacks, not streaks. */}
      <div style={{
        marginTop: 18, display: 'flex', gap: 8, fontSize: 12, color: 'var(--t3)',
        borderTop: '1px solid var(--border)', paddingTop: 12,
      }}>
        <span>{t('progress.startsThisWeek', { n: recovery.startsThisWeek })}</span>
        <span style={{ marginLeft: 'auto' }}>
          {recovery.lastComeback
            ? t('progress.lastComeback', { date: recovery.lastComeback })
            : t('progress.noComebackYet')}
        </span>
      </div>

      {toast && (
        <div style={{
          position: 'fixed', bottom: 132, left: '50%', transform: 'translateX(-50%)',
          maxWidth: 380, width: 'calc(100% - 32px)', zIndex: 3000,
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10,
          padding: '12px 16px', color: 'var(--t1)', fontSize: 13, fontWeight: 600,
          textAlign: 'center', boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
        }}>
          {toast}
        </div>
      )}
    </div>
  );
}
