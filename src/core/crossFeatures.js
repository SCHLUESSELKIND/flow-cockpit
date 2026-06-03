/**
 * Cross-Feature Bridge — connects FLOW COCKPIT features.
 *
 * Instead of features directly importing each other's internals,
 * this module provides context-gathering functions that any feature can call.
 *
 * Connections:
 * 1. Check-in → TodayFlow: Energy level for day planning
 * 2. PGS Projects → Coach: Project context for stuck/ask mode
 * 3. PGS Projects → Dashboard: Stale warnings, active count
 * 4. Check-in + Blocks → Insights: Pattern data
 * 5. Weekly Review trigger detection
 */

import { dbGetAll } from './db';

/**
 * Get today's energy from check-in (for day plan generation).
 * @returns {Promise<number|null>} Energy 1-5 or null
 */
export async function getTodayEnergy() {
  const today = new Date().toISOString().slice(0, 10);
  const checkIns = await dbGetAll('check_ins');
  const todayCheckin = checkIns.find(c => c.date === today);
  return todayCheckin?.energy ?? null;
}

/**
 * Get PGS project context for Claude coach.
 * Used by Coach Stuck/Ask mode to include project data.
 * @returns {Promise<string>} Formatted context string
 */
export async function getProjectContextForCoach() {
  try {
    const projects = await dbGetAll('pgs_projects');
    const steps = await dbGetAll('pgs_microsteps');

    const buildProjects = projects.filter(p => p.gate === 'build');
    if (buildProjects.length === 0) return '';

    const today = new Date().toISOString().slice(0, 10);
    const lines = buildProjects.map(p => {
      const pSteps = steps.filter(s => s.project_id === p.id);
      const todaySteps = pSteps.filter(s => s.planned_for === today);
      const doneToday = todaySteps.filter(s => s.status === 'done').length;
      const blockedSteps = pSteps.filter(s => s.status === 'blocked');

      const daysSinceAction = p.last_action_at
        ? Math.floor((Date.now() - new Date(p.last_action_at).getTime()) / (1000 * 60 * 60 * 24))
        : 999;

      return `${p.is_primary ? '🎯' : '⚡'} ${p.name} [${p.gate}] — Heute: ${doneToday}/${todaySteps.length} | Letzter Touch: ${daysSinceAction}d${blockedSteps.length > 0 ? ` | Blocked: ${blockedSteps[0]?.blocker_reason || blockedSteps[0]?.title}` : ''}`;
    });

    return `\nPROJEKTE (PGS):\n${lines.join('\n')}`;
  } catch {
    return '';
  }
}

/**
 * Get dashboard summary data from PGS.
 * @returns {Promise<{buildCount: number, primaryName: string|null, staleCount: number}>}
 */
export async function getPgsDashboardSummary() {
  try {
    const projects = await dbGetAll('pgs_projects');
    const buildProjects = projects.filter(p => p.gate === 'build');
    const primary = buildProjects.find(p => p.is_primary);

    const now = new Date();
    const staleCount = buildProjects.filter(p => {
      if (!p.last_action_at) return true;
      const days = Math.floor((now - new Date(p.last_action_at)) / (1000 * 60 * 60 * 24));
      return days >= 7;
    }).length;

    return {
      buildCount: buildProjects.length,
      primaryName: primary?.name || null,
      staleCount,
      totalProjects: projects.filter(p => p.gate !== 'killed').length,
    };
  } catch {
    return { buildCount: 0, primaryName: null, staleCount: 0, totalProjects: 0 };
  }
}

/**
 * Check if it's time for a Weekly Review.
 * Returns true on Sunday evenings (after 17:00) if no review this week.
 * @returns {Promise<boolean>}
 */
export async function isWeeklyReviewDue() {
  const now = new Date();
  const dayOfWeek = now.getDay(); // 0 = Sunday
  const hour = now.getHours();

  // Only trigger on Sunday after 17:00
  if (dayOfWeek !== 0 || hour < 17) return false;

  try {
    const reviews = await dbGetAll('pgs_weekly_reviews');
    // Check if already reviewed this week
    const thisWeekStart = new Date(now);
    thisWeekStart.setDate(thisWeekStart.getDate() - thisWeekStart.getDay());
    thisWeekStart.setHours(0, 0, 0, 0);

    return !reviews.some(r => new Date(r.reviewed_at) >= thisWeekStart);
  } catch {
    return false;
  }
}

/**
 * Get recent mood trend for Claude context.
 * @returns {Promise<string>} Formatted mood string
 */
export async function getMoodTrend() {
  try {
    const moods = await dbGetAll('mood_log');
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekStr = weekAgo.toISOString().slice(0, 10);

    const recent = moods
      .filter(m => m.created_at >= weekStr)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 7);

    if (recent.length === 0) return '';
    return recent.map(m => m.mood).join(' ');
  } catch {
    return '';
  }
}
