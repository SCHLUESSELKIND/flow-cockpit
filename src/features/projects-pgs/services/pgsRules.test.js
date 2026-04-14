/**
 * PGS Rules Unit Tests
 * Run with: npx vitest run src/features/projects-pgs/services/pgsRules.test.js
 */
import { describe, it, expect } from 'vitest';
import {
  canTransitionGate,
  canEnterBuild,
  canSetPrimary,
  getStaleStatus,
  getStaleProjects,
  validateMicrostepDuration,
  validateMicrostepTitle,
  suggestInitialGate,
  validateDayPlan,
  getISOWeek,
} from './pgsRules';

// ── Gate Transitions ──

describe('canTransitionGate', () => {
  it('allows inbox → validate', () => {
    expect(canTransitionGate('inbox', 'validate').allowed).toBe(true);
  });

  it('allows validate → build', () => {
    expect(canTransitionGate('validate', 'build').allowed).toBe(true);
  });

  it('blocks inbox → build (skip validate)', () => {
    expect(canTransitionGate('inbox', 'build').allowed).toBe(false);
  });

  it('allows any → killed', () => {
    expect(canTransitionGate('inbox', 'killed').allowed).toBe(true);
    expect(canTransitionGate('build', 'killed').allowed).toBe(true);
  });

  it('blocks killed → anything', () => {
    expect(canTransitionGate('killed', 'inbox').allowed).toBe(false);
    expect(canTransitionGate('killed', 'build').allowed).toBe(false);
  });

  it('allows retreat: build → validate', () => {
    expect(canTransitionGate('build', 'validate').allowed).toBe(true);
  });
});

// ── WIP Limit ──

describe('canEnterBuild', () => {
  const makeProjects = (count, gate = 'build') =>
    Array.from({ length: count }, (_, i) => ({ id: `p${i}`, gate }));

  it('allows entry when under limit', () => {
    const projects = makeProjects(4);
    expect(canEnterBuild(projects).allowed).toBe(true);
    expect(canEnterBuild(projects).currentCount).toBe(4);
  });

  it('blocks entry at limit (5)', () => {
    const projects = makeProjects(5);
    expect(canEnterBuild(projects).allowed).toBe(false);
  });

  it('blocks entry above limit', () => {
    const projects = makeProjects(6);
    expect(canEnterBuild(projects).allowed).toBe(false);
  });

  it('excludes self when checking (for gate moves)', () => {
    const projects = makeProjects(5);
    // If p0 is already in build and moving within build, exclude it
    expect(canEnterBuild(projects, 'p0').allowed).toBe(true);
  });

  it('ignores non-build projects', () => {
    const projects = [
      ...makeProjects(5),
      { id: 'p5', gate: 'inbox' },
      { id: 'p6', gate: 'validate' },
      { id: 'p7', gate: 'killed' },
    ];
    expect(canEnterBuild(projects).allowed).toBe(false);
    expect(canEnterBuild(projects).currentCount).toBe(5);
  });
});

// ── Primary ──

describe('canSetPrimary', () => {
  it('allows setting primary and returns demoteId', () => {
    const projects = [
      { id: 'p1', gate: 'build', is_primary: true },
      { id: 'p2', gate: 'build', is_primary: false },
    ];
    const result = canSetPrimary(projects, 'p2');
    expect(result.allowed).toBe(true);
    expect(result.demoteId).toBe('p1');
  });

  it('returns null demoteId when no current primary', () => {
    const projects = [
      { id: 'p1', gate: 'build', is_primary: false },
    ];
    const result = canSetPrimary(projects, 'p1');
    expect(result.demoteId).toBeNull();
  });
});

// ── Stale Detection ──

describe('getStaleStatus', () => {
  it('returns active for recent action', () => {
    const project = { last_action_at: new Date().toISOString() };
    expect(getStaleStatus(project).status).toBe('active');
  });

  it('returns warning at 7 days', () => {
    const d = new Date();
    d.setDate(d.getDate() - 8);
    expect(getStaleStatus({ last_action_at: d.toISOString() }).status).toBe('warning');
  });

  it('returns critical at 14 days', () => {
    const d = new Date();
    d.setDate(d.getDate() - 15);
    expect(getStaleStatus({ last_action_at: d.toISOString() }).status).toBe('critical');
  });

  it('returns critical for missing last_action_at', () => {
    expect(getStaleStatus({}).status).toBe('critical');
  });
});

describe('getStaleProjects', () => {
  it('only checks BUILD gate projects', () => {
    const d = new Date();
    d.setDate(d.getDate() - 20);
    const projects = [
      { id: 'p1', gate: 'build', last_action_at: d.toISOString() },
      { id: 'p2', gate: 'inbox', last_action_at: d.toISOString() },
    ];
    const stale = getStaleProjects(projects);
    expect(stale).toHaveLength(1);
    expect(stale[0].id).toBe('p1');
  });
});

// ── Microstep Validation ──

describe('validateMicrostepDuration', () => {
  it('accepts valid durations', () => {
    expect(validateMicrostepDuration(15).valid).toBe(true);
    expect(validateMicrostepDuration(25).valid).toBe(true);
    expect(validateMicrostepDuration(45).valid).toBe(true);
    expect(validateMicrostepDuration(90).valid).toBe(true);
  });

  it('rejects invalid durations', () => {
    expect(validateMicrostepDuration(10).valid).toBe(false);
    expect(validateMicrostepDuration(60).valid).toBe(false);
    expect(validateMicrostepDuration(120).valid).toBe(false);
  });
});

describe('validateMicrostepTitle', () => {
  it('accepts valid titles', () => {
    expect(validateMicrostepTitle('Hero-HTML schreiben').valid).toBe(true);
  });

  it('rejects empty titles', () => {
    expect(validateMicrostepTitle('').valid).toBe(false);
    expect(validateMicrostepTitle('   ').valid).toBe(false);
  });

  it('rejects titles over 80 chars', () => {
    expect(validateMicrostepTitle('x'.repeat(81)).valid).toBe(false);
  });
});

// ── Gate Suggestion ──

describe('suggestInitialGate', () => {
  it('suggests inbox when no DoD', () => {
    expect(suggestInitialGate({ definitionOfDone: '', initialContext: '' })).toBe('inbox');
  });

  it('suggests validate when short DoD but no context', () => {
    expect(suggestInitialGate({
      definitionOfDone: 'Site ist live und deployed',
      initialContext: '',
    })).toBe('validate');
  });

  it('suggests build when both DoD and context present', () => {
    expect(suggestInitialGate({
      definitionOfDone: 'Site ist live und deployed auf Vercel',
      initialContext: 'Ich habe schon das Design fertig und die Domain gekauft',
    })).toBe('build');
  });
});

// ── Day Plan ──

describe('validateDayPlan', () => {
  it('accepts plan with 5 or fewer steps', () => {
    const steps = Array.from({ length: 5 }, () => ({ estimated_minutes: 25 }));
    expect(validateDayPlan(steps).realistic).toBe(true);
  });

  it('rejects plan with more than 5 steps', () => {
    const steps = Array.from({ length: 6 }, () => ({ estimated_minutes: 25 }));
    expect(validateDayPlan(steps).realistic).toBe(false);
  });

  it('rejects plan over 6 hours', () => {
    const steps = Array.from({ length: 5 }, () => ({ estimated_minutes: 90 }));
    expect(validateDayPlan(steps).realistic).toBe(false);
    expect(validateDayPlan(steps).totalMinutes).toBe(450);
  });
});

// ── ISO Week ──

describe('getISOWeek', () => {
  it('returns correct format', () => {
    const week = getISOWeek(new Date('2026-04-14'));
    expect(week).toMatch(/^2026-W\d{2}$/);
  });
});
