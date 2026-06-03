// Daily progress tracking — writes the two tables the UI reads but nothing populated:
//   streaks       (StreakFlame, Milestones, Coach context, WelcomeBack)
//   daily_scores  (score history)
// Idempotent: safe to call repeatedly; today's streak is counted at most once.
// Called from the dashboard (home route) once data + crypto key are ready.

import { dbGetAll, dbAdd, dbPut, dbDelete } from './db';
import { calculateDailyScore } from '../utils/scoring';

let _pending = null; // serialise concurrent calls (dashboard re-renders) → no duplicate rows

const dayStr = (d = new Date()) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

function dayDiff(fromStr, toStr) {
  const a = new Date(fromStr); a.setHours(0, 0, 0, 0);
  const b = new Date(toStr); b.setHours(0, 0, 0, 0);
  return Math.round((b - a) / 86400000);
}

export function recordDailyProgress(profileType) {
  if (_pending) return _pending; // collapse concurrent re-renders into one write
  _pending = _record(profileType).finally(() => { _pending = null; });
  return _pending;
}

async function _record(profileType) {
  const today = dayStr();
  const [blocks, checkIns, streaks, scores] = await Promise.all([
    dbGetAll('blocks'), dbGetAll('check_ins'), dbGetAll('streaks'), dbGetAll('daily_scores'),
  ]);

  const todayBlocks = blocks.filter(b => b.date === today);
  const doneBlocks = todayBlocks.filter(b => b.status === 'done');
  const checkinToday = checkIns.find(c => c.date === today);
  const qualifies = !!checkinToday || doneBlocks.length > 0; // a "showed up" day

  // ── daily_scores: upsert today's snapshot (always reflects current state) ──
  const score = calculateDailyScore({
    blocks_done: doneBlocks.length,
    blocks_total: todayBlocks.length,
    blocks: todayBlocks,
    energy_avg: checkinToday?.energy || 3,
    checkin_done: !!checkinToday,
    profileType,
  });
  // Collapse any duplicate rows for today (self-heals earlier races), then upsert one.
  const todayScores = scores.filter(s => s.date === today);
  for (let i = 1; i < todayScores.length; i++) await dbDelete('daily_scores', todayScores[i].id);
  await dbPut('daily_scores', {
    ...(todayScores[0] || {}),
    date: today,
    blocks_total: todayBlocks.length,
    blocks_done: doneBlocks.length,
    focus_minutes: doneBlocks.reduce((s, b) => s + (b.actual_min || b.estimated_min || 0), 0),
    energy_avg: checkinToday?.energy ?? null,
    checkin_done: !!checkinToday,
    score,
  });

  // ── streaks: advance at most once per qualifying day, with a forgiving 1-day freeze ──
  if (!qualifies) return { score, streak: streaks[0]?.current || 0 };

  const s = streaks[0];
  if (!s) {
    await dbAdd('streaks', { current: 1, longest: 1, last_active_date: today, freeze_used: false });
    return { score, streak: 1 };
  }
  if (s.last_active_date === today) return { score, streak: s.current }; // already counted

  const gap = s.last_active_date ? dayDiff(s.last_active_date, today) : 999;
  let current, freezeUsed = s.freeze_used || false;
  if (gap === 1) {
    current = (s.current || 0) + 1;
    freezeUsed = false;               // clean continuation recharges the freeze
  } else if (gap === 2 && (s.current || 0) >= 3 && !freezeUsed) {
    current = (s.current || 0) + 1;   // missed exactly one day → freeze bridges it
    freezeUsed = true;
  } else {
    current = 1;                      // gap too large (or freeze spent) → gentle reset, no shame
    freezeUsed = false;
  }
  const longest = Math.max(s.longest || 0, current);
  await dbPut('streaks', { ...s, current, longest, last_active_date: today, freeze_used: freezeUsed });
  return { score, streak: current };
}
