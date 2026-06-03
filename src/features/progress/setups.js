// ─── Progress System: data model ───
// A Setup is an adaptive habit-system, not a checkbox:
//   trigger → minimum / standard / power → friction → recovery → identity.
// Copy lives in i18n (key `progress.setups.<key>.*`); structure lives here.

export const DOMAINS = {
  business: { color: 'var(--signal)' },
  body:     { color: 'var(--teal)' },
  private:  { color: 'var(--blue)' },
  brand:    { color: 'var(--purple)' },
  reset:    { color: 'var(--green)' },
};

// Three levels per setup. `min` is duration in minutes (0 = a one-move trigger that just "counts").
export const LEVELS = ['minimum', 'standard', 'power'];

// State check-in — kept to 3 (+ skip) on purpose. More = a decision before the action = abort risk.
export const STATES = [
  { id: 'clear',     icon: '◆', color: 'var(--signal)' },
  { id: 'tired',     icon: '◗', color: 'var(--t2)' },
  { id: 'avoidant',  icon: '◄', color: 'var(--red)' },
];

// Friction is diagnosis, not blame: "Was war im Weg?" — never "Warum hast du versagt?".
export const FRICTIONS = ['too_big', 'unclear', 'low_energy', 'avoidance', 'forgotten', 'wrong_time'];

// Seed setups — the research MVP: Morning Command, Body Activation, Evening Reset.
// `levels.minimum.min` etc. are minutes; the labels come from i18n.
export const SEED_SETUPS = [
  {
    key: 'morning_command',
    domain: 'business',
    icon: '☀️',
    trigger: 'first_coffee',
    levels: { minimum: 0, standard: 7, power: 25 },
  },
  {
    key: 'body_activation',
    domain: 'body',
    icon: '⚡',
    trigger: 'getting_dressed',
    levels: { minimum: 0, standard: 12, power: 45 },
  },
  {
    key: 'evening_reset',
    domain: 'private',
    icon: '🌙',
    trigger: 'after_dinner',
    levels: { minimum: 0, standard: 5, power: 15 },
  },
];

// Adaptive rule — deliberately a single visible if, NOT a learning algorithm (n is tiny for one user).
// If a setup was missed 3+ times AND the dominant friction is "too_big", suggest shrinking to minimum.
export function shouldSuggestShrink(setup, recentSessions) {
  if ((setup.missed_streak || 0) < 3) return false;
  const frictions = recentSessions
    .filter(s => s.setup_id === setup.id && s.friction)
    .slice(-5)
    .map(s => s.friction);
  if (!frictions.length) return false;
  const topFriction = mode(frictions);
  return topFriction === 'too_big' || topFriction === 'low_energy';
}

function mode(arr) {
  const counts = {};
  let best = arr[0];
  for (const v of arr) {
    counts[v] = (counts[v] || 0) + 1;
    if (counts[v] > (counts[best] || 0)) best = v;
  }
  return best;
}

// Recovery metric — "Comeback statt Streak". Days since last gap, and last comeback date.
export function recoverySummary(sessions) {
  const starts = sessions.filter(s => s.outcome === 'started' || s.outcome === 'done');
  if (!starts.length) return { comebacks: 0, lastComeback: null, startsThisWeek: 0 };
  const byDate = [...new Set(starts.map(s => s.date))].sort();
  let comebacks = 0;
  let lastComeback = null;
  for (let i = 1; i < byDate.length; i++) {
    const gap = (new Date(byDate[i]) - new Date(byDate[i - 1])) / 86400000;
    if (gap >= 2) { comebacks++; lastComeback = byDate[i]; }
  }
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const startsThisWeek = starts.filter(s => s.date >= weekAgo).length;
  return { comebacks, lastComeback, startsThisWeek };
}
