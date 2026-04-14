/**
 * PGS Rules Engine — Permissionless Gating System
 *
 * Non-negotiable rules from spec:
 * 1. WIP-Limit: Max 5 projects in BUILD gate
 * 2. Max 1 PRIMARY in BUILD
 * 3. Inbox → Validate → Build is mandatory path (no skipping)
 * 4. Microsteps max 90 minutes
 * 5. Stale = 14 days without action → modal
 */

import { GATE_ORDER, WIP_LIMIT_BUILD, MAX_PRIMARY, STALE_WARNING_DAYS, STALE_CRITICAL_DAYS, MICROSTEP_DURATIONS } from '../types';

// ── Gate Transitions ──

/**
 * Valid gate transitions.
 * Forward: inbox→validate→build→launch→maintain
 * Kill: any→killed (except already killed)
 * Backward: build→validate (retreat allowed), launch→build
 */
const VALID_TRANSITIONS = {
  inbox:    ['validate', 'killed'],
  validate: ['inbox', 'build', 'killed'],
  build:    ['validate', 'launch', 'killed'],
  launch:   ['build', 'maintain', 'killed'],
  maintain: ['build', 'killed'],
  killed:   [], // no transitions from killed (must create new project)
};

export function canTransitionGate(fromGate, toGate) {
  const valid = VALID_TRANSITIONS[fromGate];
  if (!valid) return { allowed: false, reason: `Unknown gate: ${fromGate}` };
  if (!valid.includes(toGate)) {
    return { allowed: false, reason: `Cannot move from ${fromGate} to ${toGate}. Valid targets: ${valid.join(', ')}` };
  }
  return { allowed: true };
}

// ── WIP Limit ──

/**
 * Check if a project can enter BUILD gate.
 * @param {Array} allProjects - All PGS projects
 * @param {string|null} excludeId - Project ID to exclude (for moves, not new additions)
 * @returns {{allowed: boolean, reason?: string, currentCount: number}}
 */
export function canEnterBuild(allProjects, excludeId = null) {
  const buildProjects = allProjects.filter(
    p => p.gate === 'build' && p.id !== excludeId
  );
  if (buildProjects.length >= WIP_LIMIT_BUILD) {
    return {
      allowed: false,
      reason: `WIP-Limit erreicht: ${buildProjects.length}/${WIP_LIMIT_BUILD} Projekte in BUILD. Erst eines abschließen oder pausieren.`,
      currentCount: buildProjects.length,
    };
  }
  return { allowed: true, currentCount: buildProjects.length };
}

/**
 * Check if a project can be set as PRIMARY.
 * @param {Array} allProjects
 * @param {string} projectId - The project to promote
 */
export function canSetPrimary(allProjects, projectId) {
  const currentPrimary = allProjects.find(
    p => p.is_primary && p.gate === 'build' && p.id !== projectId
  );
  // We allow it — but demote the current primary
  return {
    allowed: true,
    demoteId: currentPrimary?.id || null,
  };
}

// ── Stale Detection ──

/**
 * Check stale status of a project.
 * @param {Object} project
 * @returns {{ status: 'active'|'warning'|'critical', daysSince: number }}
 */
export function getStaleStatus(project) {
  if (!project.last_action_at) return { status: 'critical', daysSince: 999 };

  const lastAction = new Date(project.last_action_at);
  const now = new Date();
  const daysSince = Math.floor((now - lastAction) / (1000 * 60 * 60 * 24));

  if (daysSince >= STALE_CRITICAL_DAYS) return { status: 'critical', daysSince };
  if (daysSince >= STALE_WARNING_DAYS) return { status: 'warning', daysSince };
  return { status: 'active', daysSince };
}

/**
 * Get all stale projects in BUILD gate.
 * @param {Array} allProjects
 * @returns {Array} Projects with stale info
 */
export function getStaleProjects(allProjects) {
  return allProjects
    .filter(p => p.gate === 'build')
    .map(p => ({ ...p, stale: getStaleStatus(p) }))
    .filter(p => p.stale.status !== 'active');
}

// ── Microstep Validation ──

/**
 * Validate a microstep duration.
 * @param {number} minutes
 * @returns {{valid: boolean, reason?: string}}
 */
export function validateMicrostepDuration(minutes) {
  if (!MICROSTEP_DURATIONS.includes(minutes)) {
    return {
      valid: false,
      reason: `Mikroschritte müssen ${MICROSTEP_DURATIONS.join(', ')} Minuten dauern. ${minutes} min ist nicht erlaubt.`,
    };
  }
  return { valid: true };
}

/**
 * Validate microstep title.
 * @param {string} title
 */
export function validateMicrostepTitle(title) {
  if (!title || !title.trim()) return { valid: false, reason: 'Titel darf nicht leer sein.' };
  if (title.length > 80) return { valid: false, reason: 'Titel darf max. 80 Zeichen haben.' };
  return { valid: true };
}

// ── Gate Suggestions ──

/**
 * Suggest initial gate based on project data.
 * @param {Object} params
 * @param {string} params.definitionOfDone
 * @param {string} params.initialContext
 * @returns {'inbox' | 'validate' | 'build'}
 */
export function suggestInitialGate({ definitionOfDone, initialContext }) {
  if (!definitionOfDone || definitionOfDone.trim().length < 10) return 'inbox';
  if (!initialContext || initialContext.trim().length < 20) return 'validate';
  return 'build';
}

// ── Day Plan Validation ──

/**
 * Check if day plan is realistic.
 * @param {Array} microsteps - Steps planned for today
 * @returns {{realistic: boolean, totalMinutes: number, reason?: string}}
 */
export function validateDayPlan(microsteps) {
  if (microsteps.length > 5) {
    return {
      realistic: false,
      totalMinutes: microsteps.reduce((s, m) => s + m.estimated_minutes, 0),
      reason: `Max 5 Mikroschritte pro Tag. Du hast ${microsteps.length} geplant — sei ehrlich mit dir.`,
    };
  }
  const totalMinutes = microsteps.reduce((s, m) => s + m.estimated_minutes, 0);
  if (totalMinutes > 360) {
    return {
      realistic: false,
      totalMinutes,
      reason: `${totalMinutes} Minuten geplant (${Math.round(totalMinutes/60)}h). Das ist viel für ein ADHS-Gehirn. Weniger ist mehr.`,
    };
  }
  return { realistic: true, totalMinutes };
}

// ── ISO Week Helper ──

export function getISOWeek(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7);
  const week1 = new Date(d.getFullYear(), 0, 4);
  const weekNum = 1 + Math.round(((d - week1) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
  return `${d.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

export function getISOMonth(date = new Date()) {
  return date.toISOString().slice(0, 7);
}
