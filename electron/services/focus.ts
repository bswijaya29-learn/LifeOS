import type { DatabaseSync } from 'node:sqlite';
import type { ActiveFocus, FocusMode, FocusSession, FocusTotals } from '../../shared/types';
import {
  addDays,
  isoDateTimeValid,
  nowIso,
  parseLocal,
  startOfWeek,
  todayStr,
  toLocalIso,
} from '../../shared/dates';
import {
  asBool,
  asEnum,
  asInt,
  fail,
  getSettings,
  optionalId,
  optionalString,
  plainList,
  requireId,
} from '../lib/util';
import { getTask } from './tasks';

export const FOCUS_MODES = ['pomodoro', 'custom', 'short_break', 'long_break', 'free'] as const;

interface FocusRow {
  id: number;
  task_id: number | null;
  task_title: string | null;
  mode: FocusMode;
  planned_seconds: number;
  actual_seconds: number;
  completed: number;
  notes: string;
  started_at: string;
  ended_at: string;
  activity_id: number | null;
}

function mapFocus(row: FocusRow): FocusSession {
  return {
    id: row.id,
    taskId: row.task_id,
    taskTitle: row.task_title,
    mode: row.mode,
    plannedSeconds: row.planned_seconds,
    actualSeconds: row.actual_seconds,
    completed: row.completed === 1,
    notes: row.notes,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    activityId: row.activity_id,
  };
}

export function getActiveFocus(db: DatabaseSync): ActiveFocus | null {
  const row = db
    .prepare(
      `SELECT af.*, t.title AS task_title FROM active_focus af
       LEFT JOIN tasks t ON t.id = af.task_id WHERE af.id = 'focus'`,
    )
    .get() as
    | {
        mode: FocusMode;
        task_id: number | null;
        task_title: string | null;
        planned_seconds: number;
        notes: string;
        started_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    mode: row.mode,
    taskId: row.task_id,
    taskTitle: row.task_title,
    plannedSeconds: row.planned_seconds,
    notes: row.notes,
    startedAt: row.started_at,
  };
}

export function startFocus(db: DatabaseSync, input: unknown): ActiveFocus {
  if (getActiveFocus(db)) fail('Sudah ada focus session yang berjalan.');
  const timer = db.prepare("SELECT id FROM active_timer WHERE id = 'activity'").get();
  if (timer) fail('Timer aktivitas sedang berjalan. Hentikan dulu sebelum memulai focus session.');

  if (!input || typeof input !== 'object') fail('Data focus session tidak valid.');
  const data = input as {
    mode?: FocusMode;
    taskId?: number | null;
    plannedMinutes?: number;
    notes?: string;
  };
  const settings = getSettings(db);
  const mode = asEnum(data.mode, FOCUS_MODES, 'Mode fokus', 'pomodoro');
  let plannedSeconds = 0;
  if (mode === 'pomodoro') plannedSeconds = settings.focusPomodoroMinutes * 60;
  if (mode === 'short_break') plannedSeconds = settings.focusShortBreakMinutes * 60;
  if (mode === 'long_break') plannedSeconds = settings.focusLongBreakMinutes * 60;
  if (mode === 'custom') {
    plannedSeconds = asInt(data.plannedMinutes, 'Durasi custom', { min: 1, max: 300 }) * 60;
  }

  db.prepare(
    `INSERT INTO active_focus (id, mode, task_id, planned_seconds, notes, started_at, created_at)
     VALUES ('focus', ?, ?, ?, ?, ?, ?)`,
  ).run(
    mode,
    optionalId(data.taskId, 'Tugas'),
    plannedSeconds,
    optionalString(data.notes, 'Catatan', 2000),
    nowIso(),
    nowIso(),
  );
  return getActiveFocus(db)!;
}

function modeActivityName(mode: FocusMode, taskTitle: string | null): string {
  if (mode === 'short_break' || mode === 'long_break') return 'Istirahat (focus session)';
  return taskTitle ? `Fokus: ${taskTitle}` : 'Sesi fokus';
}

export interface FinishFocusResult {
  session: FocusSession;
  activityId: number | null;
  taskId: number | null;
}

export function finishFocus(db: DatabaseSync, payload: unknown = {}): FinishFocusResult {
  const active = getActiveFocus(db);
  if (!active) fail('Tidak ada focus session yang berjalan.');
  const data = (payload ?? {}) as {
    completed?: boolean;
    notes?: string;
    actualSeconds?: number;
    endAt?: string;
    addActualToTask?: boolean;
  };

  const endAt = data.endAt
    ? (() => {
        const v = String(data.endAt);
        if (!isoDateTimeValid(v)) fail('Waktu selesai tidak valid.');
        return v;
      })()
    : nowIso();
  const start = parseLocal(active.startedAt);
  const end = parseLocal(endAt);
  if (end.getTime() < start.getTime()) fail('Waktu selesai tidak boleh sebelum sesi dimulai.');

  let actualSeconds = Math.max(1, Math.round((end.getTime() - start.getTime()) / 1000));
  if (data.actualSeconds !== undefined) {
    actualSeconds = asInt(data.actualSeconds, 'Durasi aktual', { min: 1, max: 43200 });
  }
  if (actualSeconds > 43200) fail('Durasi sesi lebih dari 12 jam. Periksa waktu sebelum menyimpan.');

  const normalizedEndDate = new Date(start.getTime() + actualSeconds * 1000);
  const normalizedEnd = toLocalIso(normalizedEndDate);
  const task = active.taskId ? getTask(db, active.taskId) : null;
  const notes = data.notes !== undefined ? optionalString(data.notes, 'Catatan', 3000) : active.notes;
  const completed = asBool(data.completed, active.plannedSeconds > 0 && actualSeconds >= active.plannedSeconds);
  const isBreak = active.mode === 'short_break' || active.mode === 'long_break';

  db.exec('BEGIN IMMEDIATE');
  try {
    const activityResult = db
      .prepare(
        `INSERT INTO activities
          (name, category_id, classification, start_at, end_at, duration_seconds, description,
           task_id, course_id, source, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'focus', ?, ?)`,
      )
      .run(
        modeActivityName(active.mode, task?.title ?? null),
        task?.categoryId ?? null,
        isBreak ? 'break' : 'productive',
        active.startedAt,
        normalizedEnd,
        actualSeconds,
        notes,
        active.taskId,
        task?.courseId ?? null,
        nowIso(),
        nowIso(),
      );
    const activityId = Number(activityResult.lastInsertRowid);

    const sessionResult = db
      .prepare(
        `INSERT INTO focus_sessions
          (task_id, mode, planned_seconds, actual_seconds, completed, notes, started_at, ended_at, activity_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        active.taskId,
        active.mode,
        active.plannedSeconds,
        actualSeconds,
        completed ? 1 : 0,
        notes,
        active.startedAt,
        normalizedEnd,
        activityId,
        nowIso(),
      );

    if (task && data.addActualToTask !== false && !isBreak) {
      db.prepare('UPDATE tasks SET actual_minutes = actual_minutes + ?, updated_at = ? WHERE id = ?').run(
        Math.max(1, Math.round(actualSeconds / 60)),
        nowIso(),
        task.id,
      );
    }

    db.prepare("DELETE FROM active_focus WHERE id = 'focus'").run();
    db.exec('COMMIT');

    const session = db
      .prepare(
        `SELECT fs.*, t.title AS task_title FROM focus_sessions fs
         LEFT JOIN tasks t ON t.id = fs.task_id WHERE fs.id = ?`,
      )
      .get(Number(sessionResult.lastInsertRowid)) as unknown as FocusRow;

    return { session: mapFocus(session), activityId, taskId: active.taskId };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function cancelFocus(db: DatabaseSync): { ok: true } {
  db.prepare("DELETE FROM active_focus WHERE id = 'focus'").run();
  return { ok: true };
}

export function listFocusSessions(
  db: DatabaseSync,
  filters: { from?: string; to?: string; limit?: number; taskId?: number } = {},
): FocusSession[] {
  const where: string[] = [];
  const params: Array<string | number> = [];
  if (filters.from) {
    where.push('substr(fs.started_at, 1, 10) >= ?');
    params.push(filters.from);
  }
  if (filters.to) {
    where.push('substr(fs.started_at, 1, 10) <= ?');
    params.push(filters.to);
  }
  if (filters.taskId) {
    where.push('fs.task_id = ?');
    params.push(filters.taskId);
  }
  const sql = `SELECT fs.*, t.title AS task_title FROM focus_sessions fs
    LEFT JOIN tasks t ON t.id = fs.task_id
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY fs.started_at DESC LIMIT ?`;
  params.push(Math.min(1000, Math.max(1, filters.limit ?? 200)));
  return plainList<FocusRow>(db.prepare(sql).all(...params)).map(mapFocus);
}

export function focusTotals(db: DatabaseSync): FocusTotals {
  const today = todayStr();
  const weekStart = startOfWeek(today);
  const weekEnd = addDays(weekStart, 6);
  const sum = (from: string, to: string) =>
    (
      db
        .prepare(
          `SELECT COALESCE(SUM(actual_seconds), 0) AS s FROM focus_sessions
           WHERE substr(started_at, 1, 10) BETWEEN ? AND ?`,
        )
        .get(from, to) as { s: number }
    ).s;
  const counts = db
    .prepare('SELECT COUNT(*) AS total, COALESCE(SUM(completed), 0) AS done FROM focus_sessions')
    .get() as { total: number; done: number };
  const all = sum('0000-01-01', '9999-12-31');
  return {
    sessions: Number(counts.total),
    completedSessions: Number(counts.done),
    actualSeconds: Number(all),
    todaySeconds: Number(sum(today, today)),
    weekSeconds: Number(sum(weekStart, weekEnd)),
  };
}

export function deleteFocusSession(db: DatabaseSync, id: unknown): { ok: true } {
  const sessionId = requireId(id, 'ID sesi');
  const row = db.prepare('SELECT activity_id FROM focus_sessions WHERE id = ?').get(sessionId) as
    | { activity_id: number | null }
    | undefined;
  if (!row) fail('Sesi fokus tidak ditemukan.');
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM focus_sessions WHERE id = ?').run(sessionId);
    if (row.activity_id) db.prepare('DELETE FROM activities WHERE id = ?').run(row.activity_id);
    db.exec('COMMIT');
    return { ok: true };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
