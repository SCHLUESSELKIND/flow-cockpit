/**
 * PGS Projects Database Service
 * Encrypted wrapper around Dexie for all PGS tables.
 */
import { dbPut, dbAdd, dbGetAll, dbGet, dbDelete } from '../../../core/db';

// ── Projects ──

export async function getAllProjects() {
  return dbGetAll('pgs_projects');
}

export async function getProject(id) {
  return dbGet('pgs_projects', id);
}

export async function addProject(project) {
  const now = new Date().toISOString();
  return dbAdd('pgs_projects', {
    ...project,
    created_at: project.created_at || now,
    updated_at: now,
    last_action_at: now,
  });
}

export async function updateProject(id, updates) {
  const existing = await getProject(id);
  if (!existing) throw new Error(`Project ${id} not found`);
  return dbPut('pgs_projects', {
    ...existing,
    ...updates,
    id,
    updated_at: new Date().toISOString(),
  });
}

export async function touchProject(id) {
  return updateProject(id, { last_action_at: new Date().toISOString() });
}

export async function deleteProject(id) {
  return dbDelete('pgs_projects', id);
}

// ── Microsteps ──

export async function getMicrosteps(projectId) {
  const all = await dbGetAll('pgs_microsteps');
  return all.filter(m => m.project_id === projectId);
}

export async function getAllMicrosteps() {
  return dbGetAll('pgs_microsteps');
}

export async function getMicrostepsForDay(dateStr) {
  const all = await dbGetAll('pgs_microsteps');
  return all.filter(m => m.planned_for === dateStr);
}

export async function getMicrostepsForWeek(weekStr) {
  const all = await dbGetAll('pgs_microsteps');
  return all.filter(m => m.planned_week === weekStr);
}

export async function addMicrostep(step) {
  return dbAdd('pgs_microsteps', {
    ...step,
    created_at: step.created_at || new Date().toISOString(),
  });
}

export async function updateMicrostep(id, updates) {
  const existing = await dbGet('pgs_microsteps', id);
  if (!existing) throw new Error(`Microstep ${id} not found`);
  return dbPut('pgs_microsteps', { ...existing, ...updates, id });
}

export async function completeMicrostep(id, actualMinutes) {
  const step = await dbGet('pgs_microsteps', id);
  if (!step) return;
  await dbPut('pgs_microsteps', {
    ...step,
    status: 'done',
    actual_minutes: actualMinutes || null,
    done_at: new Date().toISOString(),
  });
  // Touch parent project
  if (step.project_id) {
    await touchProject(step.project_id);
  }
}

// ── Gate History ──

export async function addGateTransition(transition) {
  return dbAdd('pgs_gate_history', {
    ...transition,
    created_at: new Date().toISOString(),
  });
}

export async function getGateHistory(projectId) {
  const all = await dbGetAll('pgs_gate_history');
  return all.filter(h => h.project_id === projectId);
}

// ── Weekly Reviews ──

export async function addWeeklyReview(review) {
  return dbAdd('pgs_weekly_reviews', {
    ...review,
    reviewed_at: new Date().toISOString(),
  });
}

export async function getWeeklyReviews() {
  return dbGetAll('pgs_weekly_reviews');
}

export async function getWeeklyReview(week) {
  const all = await dbGetAll('pgs_weekly_reviews');
  return all.find(r => r.week === week) || null;
}

// ── Claude Interactions ──

export async function addClaudeInteraction(interaction) {
  return dbAdd('pgs_claude_interactions', {
    ...interaction,
    created_at: new Date().toISOString(),
  });
}

export async function getClaudeInteractions(projectId) {
  const all = await dbGetAll('pgs_claude_interactions');
  return projectId ? all.filter(i => i.project_id === projectId) : all;
}
