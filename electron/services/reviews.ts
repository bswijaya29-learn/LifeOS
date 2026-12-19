import type { DatabaseSync } from 'node:sqlite';
import type { DailyTarget, Review, ReviewType } from '../../shared/types';
import { addDays, dateValid, nowIso, startOfWeek, todayStr } from '../../shared/dates';
import { asEnum, fail, plainList } from '../lib/util';

function normalizePayload(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    fail('Isi review tidak valid.');
  }
  const json = JSON.stringify(payload);
  if (json.length > 50000) fail('Isi review terlalu besar.');
  return JSON.parse(json);
}

function resolvePeriod(
  type: ReviewType,
  periodStart: unknown,
): { start: string; end: string } {
  const base =
    typeof periodStart === 'string' && dateValid(periodStart) ? periodStart : todayStr();
  if (type === 'weekly') {
    const start = startOfWeek(base);
    return { start, end: addDays(start, 6) };
  }
  return { start: base, end: base };
}

export function getReview(
  db: DatabaseSync,
  type: unknown,
  periodStart: unknown,
): Review | null {
  const reviewType = asEnum(type, ['daily', 'weekly'] as const, 'Jenis review');
  const period = resolvePeriod(reviewType, periodStart);
  const row = db
    .prepare('SELECT * FROM reviews WHERE type = ? AND period_start = ?')
    .get(reviewType, period.start) as
    | {
        id: number;
        type: ReviewType;
        period_start: string;
        period_end: string;
        payload_json: string;
        created_at: string;
        updated_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    type: row.type,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    payload: JSON.parse(row.payload_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function saveReview(
  db: DatabaseSync,
  type: unknown,
  periodStart: unknown,
  payload: unknown,
): Review {
  const reviewType = asEnum(type, ['daily', 'weekly'] as const, 'Jenis review');
  const period = resolvePeriod(reviewType, periodStart);
  const clean = normalizePayload(payload);
  const now = nowIso();
  db.prepare(
    `INSERT INTO reviews (type, period_start, period_end, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(type, period_start) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`,
  ).run(reviewType, period.start, period.end, JSON.stringify(clean), now, now);
  return getReview(db, reviewType, period.start)!;
}

export function listReviews(db: DatabaseSync, type: unknown, limit = 20): Review[] {
  const reviewType = asEnum(type, ['daily', 'weekly'] as const, 'Jenis review');
  const rows = plainList<{
    id: number;
    type: ReviewType;
    period_start: string;
    period_end: string;
    payload_json: string;
    created_at: string;
    updated_at: string;
  }>(
    db
      .prepare('SELECT * FROM reviews WHERE type = ? ORDER BY period_start DESC LIMIT ?')
      .all(reviewType, Math.min(100, Math.max(1, limit))),
  );
  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    periodStart: row.period_start,
    periodEnd: row.period_end,
    payload: JSON.parse(row.payload_json),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export function getDailyTarget(db: DatabaseSync, date: unknown): DailyTarget | null {
  if (typeof date !== 'string' || !dateValid(date)) return null;
  const row = db.prepare('SELECT * FROM daily_targets WHERE date = ?').get(date) as
    | {
        date: string;
        study_minutes: number | null;
        tasks_target: number | null;
        habit_target_pct: number | null;
        note: string;
      }
    | undefined;
  if (!row) return null;
  return {
    date: row.date,
    studyMinutes: row.study_minutes,
    tasksTarget: row.tasks_target,
    habitTargetPct: row.habit_target_pct,
    note: row.note,
  };
}

export function setDailyTarget(db: DatabaseSync, input: unknown): DailyTarget {
  if (!input || typeof input !== 'object') fail('Data target harian tidak valid.');
  const data = input as Partial<DailyTarget>;
  if (typeof data.date !== 'string' || !dateValid(data.date)) fail('Tanggal target tidak valid.');
  const num = (value: unknown, min: number, max: number): number | null => {
    if (value === undefined || value === null || value === '') return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return Math.round(Math.min(max, Math.max(min, n)));
  };
  db.prepare(
    `INSERT INTO daily_targets (date, study_minutes, tasks_target, habit_target_pct, note)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET study_minutes = excluded.study_minutes,
       tasks_target = excluded.tasks_target, habit_target_pct = excluded.habit_target_pct, note = excluded.note`,
  ).run(
    data.date,
    num(data.studyMinutes, 5, 1440),
    num(data.tasksTarget, 1, 50),
    num(data.habitTargetPct, 1, 100),
    typeof data.note === 'string' ? data.note.slice(0, 1000) : '',
  );
  return getDailyTarget(db, data.date)!;
}
