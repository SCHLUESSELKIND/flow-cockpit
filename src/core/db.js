import Dexie from 'dexie';
import { encrypt, decrypt } from './crypto.js';

export const db = new Dexie('adhscockpit');

db.version(1).stores({
  profile:         '++id, type, severity, gender, strengths, config, diagnosisSource, createdAt',
  check_ins:       '++id, date, energy, sleep_hours, sleep_quality, moved, moved_minutes, mood, notes, createdAt',
  blocks:          '++id, date, title, project_id, type, priority, estimated_min, actual_min, status, subtasks, revenue_tag, close_note, started_at, completed_at',
  projects:        '++id, name, icon, phase, revenue_total, status, created_at, last_activity',
  revenue_entries: '++id, project_id, amount, currency, type, date, note',
  brain_dumps:     '++id, transcript, summary, category, sentiment, project_id, priority, kanban_column, tasks, connections, created_at',
  coach_messages:  '++id, role, content, feature_trigger, created_at',
  mood_log:        '++id, mood, intensity, trigger, note, created_at',
  daily_scores:    '++id, date, blocks_total, blocks_done, revenue_tasks, focus_minutes, energy_avg, checkin_done, score',
  streaks:         '++id, current, longest, last_active_date',
  settings:        '++id, key, value',
});

db.version(2).stores({
  evening_reviews: '++id, date, wins, challenges, grateful, tomorrow_plan, created_at',
});

db.version(3).stores({
  projects:        '++id, name, icon, color, phase, status, created_at, last_activity',
  readiness_items: '++id, project_id, title, done, critical, sort_order',
  blockers:        '++id, project_id, task, category, status, created_at',
  blocks:          '++id, date, title, project_id, type, priority, estimated_min, actual_min, status, subtasks, revenue_tag, feedback, close_note, started_at, completed_at',
});

// v4: Good-enough criteria, implementation intentions, enhanced blocks
db.version(4).stores({
  blocks:          '++id, date, title, project_id, type, priority, estimated_min, actual_min, status, subtasks, revenue_tag, feedback, close_note, good_enough, intention, started_at, completed_at, created_at',
});

// v5: Feature Fusion — Revenue Tracking entfernt (Daten archiviert, Tabelle gelöscht)
db.version(5).stores({
  revenue_entries: null, // Tabelle löschen
}).upgrade(tx => {
  // Dexie löscht die Tabelle automatisch wenn null gesetzt wird.
  // Bestehende revenue_entries gehen verloren — per Plan gewollt.
  console.log('[db] v5 migration: revenue_entries table removed (Feature Fusion)');
});

// v6: Projects PGS Module — new tables for Permissionless Gating System
db.version(6).stores({
  pgs_projects:         '++id, name, gate, is_primary, created_at, updated_at, last_action_at',
  pgs_microsteps:       '++id, project_id, status, planned_for, planned_week, energy_level, created_at',
  pgs_gate_history:     '++id, project_id, to_gate, created_at',
  pgs_weekly_reviews:   '++id, week, reviewed_at',
  pgs_claude_interactions: '++id, project_id, type, created_at',
});

// v7: Progress System (Pro) — State→Next Step / Habit→Setup / Failure→Reset.
// ps_setups: adaptive habit-systems (trigger/min/standard/power/friction/recovery/identity).
// ps_sessions: every start, reset and friction-tag — basis for "Comeback statt Streak".
db.version(7).stores({
  ps_setups:   '++id, key, domain, active, sort_order, missed_streak, created_at',
  ps_sessions: '++id, setup_id, date, level, state, friction, outcome, created_at',
});

// v8: encrypted key-value cache (e.g. AI weekly briefing) — keeps sensitive cached
// AI output out of plaintext localStorage, honouring the local-first promise.
db.version(8).stores({
  kv_cache: '++id, key, updated_at',
});

// Encryption middleware — encrypts sensitive fields before write, decrypts after read
let _cryptoKey = null;

export function setCryptoKey(key) {
  _cryptoKey = key;
}

export function getCryptoKey() {
  return _cryptoKey;
}

export function clearCryptoKey() {
  _cryptoKey = null;
}

// Tables that contain sensitive health data and need encryption
const ENCRYPTED_TABLES = [
  'profile', 'check_ins', 'blocks', 'brain_dumps',
  'coach_messages', 'mood_log', 'daily_scores', 'streaks', 'evening_reviews',
  'readiness_items', 'blockers',
  'pgs_projects', 'pgs_microsteps', 'pgs_gate_history', 'pgs_weekly_reviews', 'pgs_claude_interactions',
  'ps_setups', 'ps_sessions', 'kv_cache',
];

// Fields that are indexed and must remain unencrypted for queries
const INDEX_FIELDS = {
  profile: ['id'],
  check_ins: ['id', 'date'],
  blocks: ['id', 'date', 'status'],
  brain_dumps: ['id', 'kanban_column'],
  coach_messages: ['id'],
  mood_log: ['id'],
  daily_scores: ['id', 'date'],
  streaks: ['id'],
  evening_reviews: ['id', 'date'],
  readiness_items: ['id', 'project_id'],
  blockers: ['id', 'project_id', 'status'],
  pgs_projects: ['id', 'gate', 'is_primary', 'last_action_at'],
  pgs_microsteps: ['id', 'project_id', 'status', 'planned_for', 'planned_week'],
  pgs_gate_history: ['id', 'project_id'],
  pgs_weekly_reviews: ['id', 'week'],
  pgs_claude_interactions: ['id', 'project_id', 'type'],
  ps_setups: ['id', 'key', 'domain', 'active', 'sort_order', 'missed_streak'],
  ps_sessions: ['id', 'setup_id', 'date', 'level', 'state', 'friction', 'outcome'],
  kv_cache: ['id', 'key', 'updated_at'],
};

export async function encryptRecord(tableName, record) {
  if (!ENCRYPTED_TABLES.includes(tableName)) return record;
  if (!_cryptoKey) {
    console.warn(`[db] Writing unencrypted record to "${tableName}" — crypto key not yet initialized`);
    return record;
  }

  const keepFields = INDEX_FIELDS[tableName] || ['id'];
  const result = {};
  const sensitiveData = {};

  for (const [key, value] of Object.entries(record)) {
    if (keepFields.includes(key)) {
      result[key] = value;
    } else {
      sensitiveData[key] = value;
    }
  }

  result._encrypted = await encrypt(sensitiveData, _cryptoKey);
  return result;
}

export async function decryptRecord(tableName, record) {
  if (!_cryptoKey || !record._encrypted || !ENCRYPTED_TABLES.includes(tableName)) return record;
  const decrypted = await decrypt(record._encrypted, _cryptoKey);
  const { _encrypted, ...rest } = record;
  return { ...rest, ...decrypted };
}

// Helper to add/put with encryption
export async function dbPut(tableName, record) {
  const encrypted = await encryptRecord(tableName, record);
  return db[tableName].put(encrypted);
}

export async function dbAdd(tableName, record) {
  const encrypted = await encryptRecord(tableName, record);
  return db[tableName].add(encrypted);
}

export async function dbGetAll(tableName, filter) {
  let records;
  if (filter) {
    records = await db[tableName].where(filter).toArray();
  } else {
    records = await db[tableName].toArray();
  }
  return Promise.all(records.map(r => decryptRecord(tableName, r)));
}

export async function dbGet(tableName, id) {
  const record = await db[tableName].get(id);
  if (!record) return null;
  return decryptRecord(tableName, record);
}

export async function dbDelete(tableName, id) {
  return db[tableName].delete(id);
}

export async function dbClear(tableName) {
  return db[tableName].clear();
}

export async function dbClearAll() {
  await Promise.all(db.tables.map(t => t.clear()));
}
