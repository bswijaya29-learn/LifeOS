import type { DatabaseSync } from 'node:sqlite';
import type {
  ActiveTimer,
  Activity,
  ActivityFilters,
  ActivityInput,
  Classification,
  Task,
} from '../../shared/types';
import {
  dateOnly,
  isoDateTimeValid,
  nowIso,
  parseLocal,
  toLocalIso,
  todayStr,
} from '../../shared/dates';
import {
  asEnum,
  asInt,
  fail,
  optionalId,
  optionalString,
  placeholders,
  plainList,
  requireId,
  requireString,
} from '../lib/util';

export const CLASSIFICATIONS = ['productive', 'study', 'break', 'leisure', 'personal'] as const;

interface ActivityRow {
  id: number;
  name: string;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  classification: Classification;
  start_at: string;
  end_at: string | null;
  duration_seconds: number;
  description: string;
  task_id: number | null;
  task_title: string | null;
  course_id: number | null;
  course_name: string | null;
  skill_id: number | null;
  skill_name: string | null;
  source: Activity['source'];
  created_at: string;
}

const ACTIVITY_SELECT = `
  SELECT a.*, c.name AS category_name, c.color AS category_color, t.title AS task_title,
         co.name AS course_name, s.name AS skill_name
  FROM activities a
  LEFT JOIN categories c ON c.id = a.category_id
  LEFT JOIN tasks t ON t.id = a.task_id
  LEFT JOIN courses co ON co.id = a.course_id
  LEFT JOIN skills s ON s.id = a.skill_id
`;

function mapActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
    classification: row.classification,
    startAt: row.start_at,
    endAt: row.end_at,
    durationSeconds: row.duration_seconds,
    description: row.description,
    taskId: row.task_id,
    taskTitle: row.task_title,
    courseId: row.course_id,
    courseName: row.course_name,
    skillId: row.skill_id,
    skillName: row.skill_name,
    source: row.source,
    createdAt: row.created_at,
  };
}

export function listActivities(db: DatabaseSync, filters: ActivityFilters = {}): Activity[] {
  const where: string[] = [];
  const params: Array<string | number> = [];

  if (filters.date) {
    where.push('substr(a.start_at, 1, 10) = ?');
    params.push(filters.date);
  }
  if (filters.from) {
    where.push('substr(a.start_at, 1, 10) >= ?');
    params.push(filters.from);
  }
  if (filters.to) {
    where.push('substr(a.start_at, 1, 10) <= ?');
    params.push(filters.to);
  }
  if (filters.classification) {
    where.push('a.classification = ?');
    params.push(filters.classification);
  }
  if (filters.categoryId) {
    where.push('a.category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters.taskId) {
    where.push('a.task_id = ?');
    params.push(filters.taskId);
  }
  if (filters.courseId) {
    where.push('a.course_id = ?');
    params.push(filters.courseId);
  }
  if (filters.skillId) {
    where.push('a.skill_id = ?');
    params.push(filters.skillId);
  }
  if (filters.search?.trim()) {
    where.push('(a.name LIKE ? OR a.description LIKE ?)');
    const term = `%${filters.search.trim()}%`;
    params.push(term, term);
  }

  const sql = `${ACTIVITY_SELECT}
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY a.start_at DESC, a.id DESC
    LIMIT ?`;
  params.push(Math.min(2000, Math.max(1, filters.limit ?? 500)));

  return plainList<ActivityRow>(db.prepare(sql).all(...params)).map(mapActivity);
}

export function getActivity(db: DatabaseSync, id: unknown): Activity {
  const activityId = requireId(id, 'ID aktivitas');
  const row = db.prepare(`${ACTIVITY_SELECT} WHERE a.id = ?`).get(activityId) as
    | ActivityRow
    | undefined;
  if (!row) fail('Aktivitas tidak ditemukan.');
  return mapActivity(row);
}

function normalizeDateTime(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(`${field} wajib diisi.`);
  let trimmed = value.trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) trimmed += ':00';
  if (!isoDateTimeValid(trimmed)) fail(`${field} tidak valid.`);
  return trimmed;
}

function endFromDuration(startAt: string, minutes: number): string {
  const end = parseLocal(startAt);
  end.setMinutes(end.getMinutes() + minutes);
  return toLocalIso(end);
}

function assertNoDuplicate(
  db: DatabaseSync,
  name: string,
  startAt: string,
  excludeId: number | null = null,
): void {
  const row = db
    .prepare(
      'SELECT id FROM activities WHERE name = ? COLLATE NOCASE AND start_at = ? AND (id != ? OR ? IS NULL) LIMIT 1',
    )
    .get(name, startAt, excludeId ?? -1, excludeId) as { id: number } | undefined;
  if (row) {
    fail('Aktivitas dengan nama dan waktu mulai yang sama sudah tercatat. Hindari duplikasi.');
  }
}

function computeDuration(startAt: string, endAt: string): number {
  const seconds = Math.round((parseLocal(endAt).getTime() - parseLocal(startAt).getTime()) / 1000);
  if (seconds <= 0) fail('Waktu selesai harus setelah waktu mulai.');
  if (seconds > 86400) fail('Satu aktivitas tidak boleh lebih dari 24 jam.');
  return seconds;
}

export function createActivity(db: DatabaseSync, input: unknown): Activity {
  if (!input || typeof input !== 'object') fail('Data aktivitas tidak valid.');
  const data = input as ActivityInput;
  const name = requireString(data.name, 'Nama aktivitas', { max: 200 });
  const startAt = normalizeDateTime(data.startAt, 'Waktu mulai');

  let endAt: string | null = null;
  if (data.endAt) endAt = normalizeDateTime(data.endAt, 'Waktu selesai');
  if (!endAt && data.durationMinutes !== undefined && data.durationMinutes !== null) {
    const minutes = asInt(data.durationMinutes, 'Durasi', { min: 1, max: 1440 });
    endAt = endFromDuration(startAt, minutes);
  }
  if (!endAt) fail('Waktu selesai atau durasi wajib diisi.');

  const durationSeconds = computeDuration(startAt, endAt);
  assertNoDuplicate(db, name, startAt);

  const result = db
    .prepare(
      `INSERT INTO activities
        (name, category_id, classification, start_at, end_at, duration_seconds, description,
         task_id, course_id, skill_id, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      name,
      optionalId(data.categoryId, 'Kategori'),
      asEnum(data.classification, CLASSIFICATIONS, 'Klasifikasi', 'productive'),
      startAt,
      endAt,
      durationSeconds,
      optionalString(data.description, 'Deskripsi', 5000),
      optionalId(data.taskId, 'Tugas'),
      optionalId(data.courseId, 'Mata kuliah'),
      optionalId(data.skillId, 'Skill'),
      asEnum(data.source, ['manual', 'timer', 'focus', 'import'] as const, 'Sumber', 'manual'),
      nowIso(),
      nowIso(),
    );

  return getActivity(db, Number(result.lastInsertRowid));
}

export function updateActivity(db: DatabaseSync, id: unknown, patch: unknown): Activity {
  const activityId = requireId(id, 'ID aktivitas');
  const current = getActivity(db, activityId);
  if (!patch || typeof patch !== 'object') fail('Data aktivitas tidak valid.');
  const data = patch as Partial<ActivityInput>;

  const name = data.name !== undefined ? requireString(data.name, 'Nama aktivitas', { max: 200 }) : current.name;
  const startAt =
    data.startAt !== undefined ? normalizeDateTime(data.startAt, 'Waktu mulai') : current.startAt;

  let endAt = current.endAt;
  if (data.endAt !== undefined) {
    endAt = data.endAt ? normalizeDateTime(data.endAt, 'Waktu selesai') : null;
  }
  if (!endAt && data.durationMinutes !== undefined && data.durationMinutes !== null) {
    const minutes = asInt(data.durationMinutes, 'Durasi', { min: 1, max: 1440 });
    endAt = endFromDuration(startAt, minutes);
  }
  if (!endAt) fail('Waktu selesai wajib diisi.');

  const durationSeconds = computeDuration(startAt, endAt);
  assertNoDuplicate(db, name, startAt, activityId);

  db.prepare(
    `UPDATE activities SET name = ?, category_id = ?, classification = ?, start_at = ?, end_at = ?,
      duration_seconds = ?, description = ?, task_id = ?, course_id = ?, skill_id = ?, updated_at = ?
     WHERE id = ?`,
  ).run(
    name,
    data.categoryId !== undefined ? optionalId(data.categoryId, 'Kategori') : current.categoryId,
    data.classification !== undefined
      ? asEnum(data.classification, CLASSIFICATIONS, 'Klasifikasi', 'productive')
      : current.classification,
    startAt,
    endAt,
    durationSeconds,
    data.description !== undefined
      ? optionalString(data.description, 'Deskripsi', 5000)
      : current.description,
    data.taskId !== undefined ? optionalId(data.taskId, 'Tugas') : current.taskId,
    data.courseId !== undefined ? optionalId(data.courseId, 'Mata kuliah') : current.courseId,
    data.skillId !== undefined ? optionalId(data.skillId, 'Skill') : current.skillId,
    nowIso(),
    activityId,
  );

  return getActivity(db, activityId);
}

export function deleteActivity(db: DatabaseSync, id: unknown): { ok: true } {
  const activityId = requireId(id, 'ID aktivitas');
  const result = db.prepare('DELETE FROM activities WHERE id = ?').run(activityId);
  if (Number(result.changes) === 0) fail('Aktivitas tidak ditemukan.');
  return { ok: true };
}

export function getActiveTimer(db: DatabaseSync): ActiveTimer | null {
  const row = db
    .prepare(
      `SELECT at.*, c.name AS category_name, t.title AS task_title
       FROM active_timer at
       LEFT JOIN categories c ON c.id = at.category_id
       LEFT JOIN tasks t ON t.id = at.task_id
       WHERE at.id = 'activity'`,
    )
    .get() as
    | {
        name: string;
        category_id: number | null;
        category_name: string | null;
        classification: Classification;
        task_id: number | null;
        task_title: string | null;
        description: string;
        started_at: string;
      }
    | undefined;
  if (!row) return null;
  return {
    name: row.name,
    categoryId: row.category_id,
    categoryName: row.category_name,
    classification: row.classification,
    taskId: row.task_id,
    taskTitle: row.task_title,
    description: row.description,
    startedAt: row.started_at,
  };
}

export function startTimer(db: DatabaseSync, input: unknown): ActiveTimer {
  if (getActiveTimer(db)) fail('Masih ada timer aktivitas yang berjalan. Hentikan dulu.');
  const focus = db.prepare("SELECT id FROM active_focus WHERE id = 'focus'").get();
  if (focus) fail('Focus session sedang berjalan. Selesaikan dulu sebelum memulai timer aktivitas.');

  if (!input || typeof input !== 'object') fail('Data timer tidak valid.');
  const data = input as Partial<ActivityInput> & { name?: string };
  const name = requireString(data.name ?? 'Aktivitas', 'Nama aktivitas', { max: 200 });

  db.prepare(
    `INSERT INTO active_timer (id, name, category_id, classification, task_id, description, started_at, created_at)
     VALUES ('activity', ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    name,
    optionalId(data.categoryId, 'Kategori'),
    asEnum(data.classification, CLASSIFICATIONS, 'Klasifikasi', 'productive'),
    optionalId(data.taskId, 'Tugas'),
    optionalString(data.description, 'Deskripsi', 5000),
    nowIso(),
    nowIso(),
  );
  return getActiveTimer(db)!;
}

export function stopTimer(
  db: DatabaseSync,
  payload: { endAt?: string; name?: string; classification?: Classification } = {},
): Activity {
  const active = getActiveTimer(db);
  if (!active) fail('Tidak ada timer aktivitas yang berjalan.');

  const endAt = payload.endAt ? normalizeDateTime(payload.endAt, 'Waktu selesai') : nowIso();
  const startDate = parseLocal(active.startedAt);
  let endDate = parseLocal(endAt);
  if (endDate.getTime() < startDate.getTime()) fail('Waktu selesai tidak boleh sebelum waktu mulai.');
  if (endDate.getTime() - startDate.getTime() > 86400 * 1000) {
    fail('Timer berjalan lebih dari 24 jam. Periksa waktu sebelum menyimpan.');
  }
  if (endDate.getTime() < startDate.getTime() + 1000) {
    endDate = new Date(startDate.getTime() + 1000);
  }
  const normalizedEnd = toLocalIso(endDate);
  const durationSeconds = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / 1000),
  );

  const name = payload.name?.trim()
    ? requireString(payload.name, 'Nama aktivitas', { max: 200 })
    : active.name;

  const tx = db.prepare('SELECT 1');
  tx.get();

  db.exec('BEGIN IMMEDIATE');
  try {
    const result = db
      .prepare(
        `INSERT INTO activities
          (name, category_id, classification, start_at, end_at, duration_seconds, description,
           task_id, source, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'timer', ?, ?)`,
      )
      .run(
        name,
        active.categoryId,
        payload.classification ?? active.classification,
        active.startedAt,
        normalizedEnd,
        durationSeconds,
        active.description,
        active.taskId,
        nowIso(),
        nowIso(),
      );
    db.prepare("DELETE FROM active_timer WHERE id = 'activity'").run();
    db.exec('COMMIT');
    return getActivity(db, Number(result.lastInsertRowid));
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function cancelTimer(db: DatabaseSync): { ok: true } {
  db.prepare("DELETE FROM active_timer WHERE id = 'activity'").run();
  return { ok: true };
}

export function activityFacets(db: DatabaseSync): {
  categories: Array<{ id: number; name: string; color: string }>;
  tasks: Array<Pick<Task, 'id' | 'title'>>;
} {
  const categories = plainList<{ id: number; name: string; color: string }>(
    db.prepare('SELECT id, name, color FROM categories ORDER BY position').all(),
  );
  const tasks = plainList<{ id: number; title: string }>(
    db
      .prepare("SELECT id, title FROM tasks WHERE status != 'completed' AND archived = 0 ORDER BY deadline IS NULL, deadline LIMIT 200")
      .all(),
  );
  return { categories, tasks };
}

export function recentActivityNames(db: DatabaseSync, limit = 8): string[] {
  const rows = db
    .prepare(
      `SELECT name, MAX(start_at) AS last FROM activities GROUP BY name ORDER BY last DESC LIMIT ?`,
    )
    .all(limit) as Array<{ name: string; last: string }>;
  return rows.map((row) => row.name);
}

export function activitiesOnDay(db: DatabaseSync, date = todayStr()): Activity[] {
  return listActivities(db, { date, limit: 500 });
}

export function activityMarkers(db: DatabaseSync, ids: number[]): Activity[] {
  if (ids.length === 0) return [];
  return plainList<ActivityRow>(
    db.prepare(`${ACTIVITY_SELECT} WHERE a.id IN (${placeholders(ids.length)})`).all(...ids),
  ).map(mapActivity);
}

export function activityDayKey(startAt: string): string {
  return dateOnly(startAt);
}
