/**
 * FLOW COCKPIT Projects Module — Type Definitions
 * Based on FLOW-COCKPIT-PROJECTS-MODULE-SPEC.md
 */

/**
 * @typedef {'inbox' | 'validate' | 'build' | 'launch' | 'maintain' | 'killed'} Gate
 */

/**
 * @typedef {'deep' | 'shallow' | 'admin'} EnergyLevel
 */

/**
 * @typedef {'suggested' | 'planned' | 'in_progress' | 'done' | 'skipped' | 'blocked'} MicrostepStatus
 */

/**
 * @typedef {15 | 25 | 45 | 90} MicrostepDuration
 */

/**
 * @typedef {Object} PgsProject
 * @property {string} id - UUID
 * @property {string} name
 * @property {Gate} gate
 * @property {boolean} is_primary - Max 1 in BUILD
 * @property {string} definition_of_done
 * @property {string} initial_context - Voice transcript or text
 * @property {string|null} validate_who
 * @property {string|null} validate_what
 * @property {string|null} validate_why_me
 * @property {string[]|null} tech_stack
 * @property {string|null} deadline
 * @property {'hard'|'soft'|null} deadline_type
 * @property {'boring'|'mixed'|'exciting'|null} energy_profile
 * @property {string[]} linked_project_ids
 * @property {{label:string, url:string}[]} external_links
 * @property {string} created_at - ISO
 * @property {string} updated_at - ISO
 * @property {string} last_action_at - ISO, for stale detection
 * @property {string|null} killed_reason
 * @property {string|null} killed_at - ISO
 */

/**
 * @typedef {Object} Microstep
 * @property {string} id
 * @property {string} project_id
 * @property {string} title - Max 80 chars
 * @property {MicrostepDuration} estimated_minutes
 * @property {EnergyLevel} energy_level
 * @property {MicrostepStatus} status
 * @property {string|null} planned_for - ISO date for day plan
 * @property {string|null} planned_week - ISO week e.g. "2026-W16"
 * @property {string|null} planned_month - "2026-04"
 * @property {number|null} actual_minutes
 * @property {string|null} blocker_reason
 * @property {'claude'|'user'} generated_by
 * @property {string} generated_at - ISO
 * @property {string|null} parent_microstep_id
 * @property {string} created_at
 * @property {string|null} done_at
 */

/**
 * @typedef {Object} GateTransition
 * @property {string} id
 * @property {string} project_id
 * @property {string|null} from_gate
 * @property {string} to_gate
 * @property {string|null} reason
 * @property {'user'|'system_stale'|'system_review'} triggered_by
 * @property {string} created_at
 */

/**
 * @typedef {Object} WeeklyReview
 * @property {string} id
 * @property {string} week - "2026-W16"
 * @property {string} reviewed_at - ISO
 * @property {{project_id:string, moves:boolean, wants:boolean, next_step:string}[]} project_states
 * @property {{project_id:string, decision:'continue'|'pause'|'kill'|'promote_primary'}[]} decisions
 */

/**
 * @typedef {Object} ClaudeInteraction
 * @property {string} id
 * @property {string|null} project_id
 * @property {'onboarding'|'plan_day'|'plan_week'|'plan_month'|'suggest_step'|'review'} type
 * @property {string} prompt_summary
 * @property {string} response_summary
 * @property {'accepted'|'modified'|'rejected'|null} user_action
 * @property {string} created_at
 */

// Gate order for validation
export const GATE_ORDER = ['inbox', 'validate', 'build', 'launch', 'maintain'];

// WIP limits
export const WIP_LIMIT_BUILD = 5;
export const MAX_PRIMARY = 1;

// Stale thresholds (days)
export const STALE_WARNING_DAYS = 7;
export const STALE_CRITICAL_DAYS = 14;

// Microstep duration options
export const MICROSTEP_DURATIONS = [15, 25, 45, 90];

// Energy levels
export const ENERGY_LEVELS = ['deep', 'shallow', 'admin'];
