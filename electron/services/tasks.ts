import type { DatabaseSync } from 'node:sqlite';
import type {
  Priority,
  Recurrence,
  Subtask,
  Task,
  TaskFilters,
  TaskHistoryEntry,
  TaskInput,
  TaskStatus,
} from '../../shared/types';
import {
  addDays,
  addMonths,
  dateOnly,
  dateValid,
  isoDateTimeValid,
  nowIso,
  todayStr,
} from '../../shared/dates';
import {
  addTaskHistory,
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

export const PRIORITIES = ['critical', 'high', 'medium', 'low'] as const;
export const STATUSES = ['backlog', 'todo', 'in_progress', 'completed'] as const;
export const RECURRENCES = ['none', 'daily', 'weekly', 'monthly'] as const;

interface TaskRow {
  id: number;
  title: string;
  description: string;
  category_id: number | null;
  category_name: string | null;
  category_color: string | null;
  course_id: number | null;
  course_name: string | null;
  project_id: number | null;
  project_name: string | null;
  priority: Priority;
  status: TaskStatus;
  deadline: string | null;
  estimated_minutes: number;
  actual_minutes: number;
  notes: string;
  recurrence: Recurrence;
  recurrence_source_id: number | null;
  reschedule_count: number;
  archived: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

const TASK_SELECT = `
  SELECT t.*, c.name AS category_name, c.color AS category_color,
         co.name AS course_name, p.name AS project_name
  FROM tasks t
  LEFT JOIN categories c ON c.id = t.category_id
  LEFT JOIN courses co ON co.id = t.course_id
  LEFT JOIN projects p ON p.id = t.project_id
`;

function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    categoryName: row.category_name,
    categoryColor: row.category_color,
    courseId: row.course_id,
    courseName: row.course_name,
    projectId: row.project_id,
    projectName: row.project_name,
    priority: row.priority,
    status: row.status,
    deadline: row.deadline,
    estimatedMinutes: row.estimated_minutes,
    actualMinutes: row.actual_minutes,
    notes: row.notes,
    recurrence: row.recurrence,
    recurrenceSourceId: row.recurrence_source_id,
    rescheduleCount: row.reschedule_count,
    archived: row.archived === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    completedAt: row.completed_at,
    tags: [],
    subtasks: [],
  };
}

function attachRelations(db: DatabaseSync, tasks: Task[]): Task[] {
  if (tasks.length === 0) return tasks;
  const ids = tasks.map((task) => task.id);
  const mark = placeholders(ids.length);

  const subtasks = plainList<{
    id: number;
    task_id: number;
    title: string;
    done: number;
    position: number;
  }>(
    db
      .prepare(
        `SELECT id, task_id, title, done, position FROM subtasks WHERE task_id IN (${mark}) ORDER BY position, id`,
      )
      .all(...ids),
  );

  const tags = plainList<{ task_id: number; name: string }>(
    db
      .prepare(
        `SELECT tt.task_id, tg.name FROM task_tags tt JOIN tags tg ON tg.id = tt.tag_id WHERE tt.task_id IN (${mark}) ORDER BY tg.name`,
      )
      .all(...ids),
  );

  const byId = new Map(tasks.map((task) => [task.id, task]));
  for (const sub of subtasks) {
    byId.get(sub.task_id)?.subtasks.push({
      id: sub.id,
      taskId: sub.task_id,
      title: sub.title,
      done: sub.done === 1,
      position: sub.position,
    });
  }
  for (const tag of tags) {
    byId.get(tag.task_id)?.tags.push(tag.name);
  }
  return tasks;
}

export function listTasks(db: DatabaseSync, filters: TaskFilters = {}): Task[] {
  const where: string[] = [];
  const params: Array<string | number> = [];
  const today = todayStr();

  if (!filters.includeArchived) where.push('t.archived = 0');

  if (filters.view && filters.view !== 'all' && filters.view !== 'kanban') {
    switch (filters.view) {
      case 'today':
        where.push('substr(t.deadline, 1, 10) = ?');
        params.push(today);
        break;
      case 'upcoming':
        where.push("t.status != 'completed' AND t.deadline IS NOT NULL AND substr(t.deadline, 1, 10) > ?");
        params.push(today);
        break;
      case 'overdue':
        where.push(
          "t.status != 'completed' AND t.deadline IS NOT NULL AND substr(t.deadline, 1, 10) < ?",
        );
        params.push(today);
        break;
      case 'completed':
        where.push("t.status = 'completed'");
        break;
      case 'backlog':
        where.push("t.status = 'backlog'");
        break;
    }
  }

  if (filters.status) {
    where.push('t.status = ?');
    params.push(filters.status);
  }
  if (filters.priority) {
    where.push('t.priority = ?');
    params.push(filters.priority);
  }
  if (filters.categoryId) {
    where.push('t.category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters.projectId) {
    where.push('t.project_id = ?');
    params.push(filters.projectId);
  }
  if (filters.courseId) {
    where.push('t.course_id = ?');
    params.push(filters.courseId);
  }
  if (filters.search?.trim()) {
    const term = `%${filters.search.trim()}%`;
    where.push('(t.title LIKE ? OR t.description LIKE ? OR t.notes LIKE ?)');
    params.push(term, term, term);
  }

  const sql = `${TASK_SELECT}
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END,
      CASE t.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
      CASE WHEN t.deadline IS NULL THEN 1 ELSE 0 END,
      t.deadline, t.created_at DESC
    LIMIT ?`;

  params.push(Math.min(1000, Math.max(1, filters.limit ?? 500)));
  const rows = plainList<TaskRow>(db.prepare(sql).all(...params));
  return attachRelations(db, rows.map(mapTask));
}

export function getTask(db: DatabaseSync, id: unknown): Task {
  const taskId = requireId(id, 'ID tugas');
  const row = db.prepare(`${TASK_SELECT} WHERE t.id = ?`).get(taskId) as TaskRow | undefined;
  if (!row) fail('Tugas tidak ditemukan.');
  return attachRelations(db, [mapTask(row)])[0]!;
}

function normalizeDeadline(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') fail('Deadline tidak valid.');
  const trimmed = value.trim();
  if (!trimmed) return null;
  const isDate: boolean = dateValid(trimmed);
  if (isDate) return trimmed;
  const iso = trimmed.replace(' ', 'T');
  if (!isoDateTimeValid(iso)) {
    fail('Deadline harus berupa tanggal atau tanggal + waktu yang valid.');
  }
  return iso;
}

function normalizeTags(value: unknown): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail('Tags tidak valid.');
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const tag = item.trim().slice(0, 30);
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
    if (result.length >= 10) break;
  }
  return result;
}

function syncTags(db: DatabaseSync, taskId: number, tags: string[]): void {
  db.prepare('DELETE FROM task_tags WHERE task_id = ?').run(taskId);
  const insertTag = db.prepare('INSERT INTO tags (name) VALUES (?) ON CONFLICT(name) DO NOTHING');
  const findTag = db.prepare('SELECT id FROM tags WHERE name = ? COLLATE NOCASE');
  const link = db.prepare('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)');
  for (const tag of tags) {
    insertTag.run(tag);
    const row = findTag.get(tag) as { id: number } | undefined;
    if (row) link.run(taskId, row.id);
  }
}

interface SubtaskDraft {
  id?: number;
  title: string;
  done?: boolean;
}

function normalizeSubtasks(value: unknown): SubtaskDraft[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail('Subtask tidak valid.');
  const result: SubtaskDraft[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 300) : '';
    if (!title) continue;
    const draft: SubtaskDraft = { title, done: obj.done === true || obj.done === 1 };
    if (typeof obj.id === 'number' && obj.id > 0) draft.id = obj.id;
    result.push(draft);
    if (result.length >= 50) break;
  }
  return result;
}

function syncSubtasks(db: DatabaseSync, taskId: number, subtasks: SubtaskDraft[]): void {
  const existing = plainList<Subtask>(
    db.prepare('SELECT id FROM subtasks WHERE task_id = ?').all(taskId),
  );
  const keep = new Set(subtasks.filter((sub) => sub.id).map((sub) => sub.id));
  for (const sub of existing) {
    if (!keep.has(sub.id)) db.prepare('DELETE FROM subtasks WHERE id = ?').run(sub.id);
  }
  subtasks.forEach((sub, index) => {
    if (sub.id) {
      db.prepare('UPDATE subtasks SET title = ?, done = ?, position = ? WHERE id = ? AND task_id = ?').run(
        sub.title,
        sub.done ? 1 : 0,
        index,
        sub.id,
        taskId,
      );
    } else {
      db.prepare('INSERT INTO subtasks (task_id, title, done, position) VALUES (?, ?, ?, ?)').run(
        taskId,
        sub.title,
        sub.done ? 1 : 0,
        index,
      );
    }
  });
}

export function createTask(db: DatabaseSync, input: unknown): Task {
  if (!input || typeof input !== 'object') fail('Data tugas tidak valid.');
  const data = input as TaskInput;
  const title = requireString(data.title, 'Judul tugas', { max: 200 });
  const now = nowIso();

  const result = db
    .prepare(
      `INSERT INTO tasks
        (title, description, category_id, course_id, project_id, priority, status, deadline,
         estimated_minutes, actual_minutes, notes, recurrence, created_at, updated_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      title,
      optionalString(data.description, 'Deskripsi', 10000),
      optionalId(data.categoryId, 'Kategori'),
      optionalId(data.courseId, 'Mata kuliah'),
      optionalId(data.projectId, 'Proyek'),
      asEnum(data.priority, PRIORITIES, 'Prioritas', 'medium'),
      asEnum(data.status, STATUSES, 'Status', 'todo'),
      normalizeDeadline(data.deadline),
      asInt(data.estimatedMinutes, 'Estimasi durasi', { max: 10080 }),
      asInt(data.actualMinutes, 'Durasi aktual', { max: 100000 }),
      optionalString(data.notes, 'Catatan', 20000),
      asEnum(data.recurrence, RECURRENCES, 'Pengulangan', 'none'),
      now,
      now,
      data.status === 'completed' ? now : null,
    );

  const taskId = Number(result.lastInsertRowid);
  syncTags(db, taskId, normalizeTags(data.tags));
  syncSubtasks(db, taskId, normalizeSubtasks(data.subtasks));
  addTaskHistory(db, taskId, 'created', 'Tugas dibuat.');
  return getTask(db, taskId);
}

function nextOccurrenceDeadline(deadline: string | null, recurrence: Recurrence): string {
  const anchor = deadline ? dateOnly(deadline) : todayStr();
  const nextDate =
    recurrence === 'daily'
      ? addDays(anchor, 1)
      : recurrence === 'weekly'
        ? addDays(anchor, 7)
        : addMonths(anchor, 1);
  if (deadline && deadline.includes('T')) {
    return `${nextDate}T${deadline.slice(11, 19)}`;
  }
  return `${nextDate}T09:00:00`;
}

function createNextOccurrence(db: DatabaseSync, task: Task): number | null {
  if (task.recurrence === 'none') return null;
  const nextDeadline = nextOccurrenceDeadline(task.deadline, task.recurrence);
  const sourceId = task.recurrenceSourceId ?? task.id;
  const existing = db
    .prepare(
      "SELECT id FROM tasks WHERE recurrence_source_id = ? AND status != 'completed' LIMIT 1",
    )
    .get(sourceId) as { id: number } | undefined;
  if (existing) return null;

  const now = nowIso();
  const result = db
    .prepare(
      `INSERT INTO tasks
        (title, description, category_id, course_id, project_id, priority, status, deadline,
         estimated_minutes, notes, recurrence, recurrence_source_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'todo', ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      task.title,
      task.description,
      task.categoryId,
      task.courseId,
      task.projectId,
      task.priority,
      nextDeadline,
      task.estimatedMinutes,
      task.notes,
      task.recurrence,
      sourceId,
      now,
      now,
    );
  const newId = Number(result.lastInsertRowid);
  syncTags(db, newId, task.tags);
  syncSubtasks(
    db,
    newId,
    task.subtasks.map((sub) => ({ title: sub.title, done: false })),
  );
  addTaskHistory(db, newId, 'recurred', `Dibuat otomatis dari tugas berulang #${task.id}.`);
  addTaskHistory(db, task.id, 'recurrence', `Tugas berikutnya dibuat (#${newId}).`);
  return newId;
}

export function updateTask(db: DatabaseSync, id: unknown, patch: unknown): Task {
  const taskId = requireId(id, 'ID tugas');
  if (!patch || typeof patch !== 'object') fail('Data tugas tidak valid.');
  const data = patch as Partial<TaskInput> & { archived?: boolean };
  const current = getTask(db, taskId);
  const fields: string[] = [];
  const params: Array<string | number | null> = [];

  const push = (column: string, value: string | number | null) => {
    fields.push(`${column} = ?`);
    params.push(value);
  };

  if (data.title !== undefined) push('title', requireString(data.title, 'Judul tugas', { max: 200 }));
  if (data.description !== undefined)
    push('description', optionalString(data.description, 'Deskripsi', 10000));
  if (data.categoryId !== undefined) push('category_id', optionalId(data.categoryId, 'Kategori'));
  if (data.courseId !== undefined) push('course_id', optionalId(data.courseId, 'Mata kuliah'));
  if (data.projectId !== undefined) push('project_id', optionalId(data.projectId, 'Proyek'));
  if (data.priority !== undefined)
    push('priority', asEnum(data.priority, PRIORITIES, 'Prioritas', 'medium'));
  if (data.estimatedMinutes !== undefined)
    push('estimated_minutes', asInt(data.estimatedMinutes, 'Estimasi durasi', { max: 10080 }));
  if (data.actualMinutes !== undefined)
    push('actual_minutes', asInt(data.actualMinutes, 'Durasi aktual', { max: 100000 }));
  if (data.notes !== undefined) push('notes', optionalString(data.notes, 'Catatan', 20000));
  if (data.recurrence !== undefined)
    push('recurrence', asEnum(data.recurrence, RECURRENCES, 'Pengulangan', 'none'));
  if (data.archived !== undefined) push('archived', data.archived ? 1 : 0);

  if (data.deadline !== undefined) {
    const nextDeadline = normalizeDeadline(data.deadline);
    push('deadline', nextDeadline);
    if (current.deadline && current.deadline !== nextDeadline) {
      push('reschedule_count', current.rescheduleCount + 1);
      addTaskHistory(
        db,
        taskId,
        'rescheduled',
        `Deadline diubah dari ${current.deadline} ke ${nextDeadline ?? 'tanpa deadline'}.`,
        current.deadline,
        nextDeadline,
      );
    }
  }

  if (data.status !== undefined) {
    const status = asEnum(data.status, STATUSES, 'Status', 'todo');
    push('status', status);
    if (status !== current.status) {
      if (status === 'completed') {
        push('completed_at', nowIso());
        addTaskHistory(db, taskId, 'completed', 'Tugas diselesaikan.', current.status, status);
      } else if (current.status === 'completed') {
        push('completed_at', null);
        addTaskHistory(db, taskId, 'reopened', 'Tugas dibuka kembali.', current.status, status);
      } else {
        addTaskHistory(db, taskId, 'status', 'Status tugas diubah.', current.status, status);
      }
    }
  }

  if (fields.length > 0) {
    push('updated_at', nowIso());
    db.prepare(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`).run(...params, taskId);
  }

  if (data.tags !== undefined) syncTags(db, taskId, normalizeTags(data.tags));
  if (data.subtasks !== undefined) syncSubtasks(db, taskId, normalizeSubtasks(data.subtasks));

  const updated = getTask(db, taskId);
  if (updated.status === 'completed' && current.status !== 'completed') {
    createNextOccurrence(db, updated);
  }
  return getTask(db, taskId);
}

export function completeTask(db: DatabaseSync, id: unknown, actualMinutes?: unknown): Task {
  const taskId = requireId(id, 'ID tugas');
  const patch: Record<string, unknown> = { status: 'completed' };
  if (actualMinutes !== undefined && actualMinutes !== null && actualMinutes !== '') {
    patch.actualMinutes = asInt(actualMinutes, 'Durasi aktual', { max: 100000 });
  }
  return updateTask(db, taskId, patch);
}

export function rescheduleTask(
  db: DatabaseSync,
  id: unknown,
  deadline: unknown,
  note?: unknown,
): Task {
  const taskId = requireId(id, 'ID tugas');
  const current = getTask(db, taskId);
  const next = normalizeDeadline(deadline);
  if (!next) fail('Tanggal baru wajib diisi.');
  if (current.deadline === next) return current;

  const noteText = optionalString(note, 'Catatan', 1000);
  const wasCompleted = current.status === 'completed';
  db.prepare(
    `UPDATE tasks SET deadline = ?, reschedule_count = reschedule_count + 1, updated_at = ?,
      status = ?, completed_at = ? WHERE id = ?`,
  ).run(next, nowIso(), wasCompleted ? 'todo' : current.status, null, taskId);

  addTaskHistory(
    db,
    taskId,
    'rescheduled',
    `Dijadwalkan ulang dari ${current.deadline ?? 'tanpa deadline'} ke ${next}.${noteText ? ` Catatan: ${noteText}` : ''}`,
    current.deadline,
    next,
  );
  if (wasCompleted) {
    addTaskHistory(db, taskId, 'reopened', 'Tugas dibuka kembali karena dijadwalkan ulang.');
  }
  return getTask(db, taskId);
}

export function setTaskArchived(db: DatabaseSync, id: unknown, archived: unknown): Task {
  const taskId = requireId(id, 'ID tugas');
  db.prepare('UPDATE tasks SET archived = ?, updated_at = ? WHERE id = ?').run(
    archived ? 1 : 0,
    nowIso(),
    taskId,
  );
  addTaskHistory(db, taskId, 'archive', archived ? 'Tugas diarsipkan.' : 'Tugas dipulihkan dari arsip.');
  return getTask(db, taskId);
}

export function deleteTask(db: DatabaseSync, id: unknown): { ok: true } {
  const taskId = requireId(id, 'ID tugas');
  const result = db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);
  if (Number(result.changes) === 0) fail('Tugas tidak ditemukan.');
  return { ok: true };
}

export function taskHistory(db: DatabaseSync, id: unknown): TaskHistoryEntry[] {
  const taskId = requireId(id, 'ID tugas');
  return plainList<TaskHistoryEntry>(
    db
      .prepare('SELECT * FROM task_history WHERE task_id = ? ORDER BY created_at DESC, id DESC')
      .all(taskId),
  ).map((row: any) => ({
    id: row.id,
    taskId: row.task_id,
    type: row.type,
    message: row.message,
    fromValue: row.from_value,
    toValue: row.to_value,
    createdAt: row.created_at,
  }));
}

export function addSubtask(db: DatabaseSync, taskId: unknown, title: unknown): Subtask {
  const id = requireId(taskId, 'ID tugas');
  const clean = requireString(title, 'Subtask', { max: 300 });
  const maxRow = db.prepare('SELECT COALESCE(MAX(position), -1) AS p FROM subtasks WHERE task_id = ?').get(id) as {
    p: number;
  };
  const result = db
    .prepare('INSERT INTO subtasks (task_id, title, done, position) VALUES (?, ?, 0, ?)')
    .run(id, clean, Number(maxRow.p) + 1);
  db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(nowIso(), id);
  const row = db.prepare('SELECT * FROM subtasks WHERE id = ?').get(Number(result.lastInsertRowid)) as any;
  return {
    id: row.id,
    taskId: row.task_id,
    title: row.title,
    done: row.done === 1,
    position: row.position,
  };
}

export function toggleSubtask(db: DatabaseSync, id: unknown, done?: unknown): Subtask {
  const subId = requireId(id, 'ID subtask');
  const current = db.prepare('SELECT * FROM subtasks WHERE id = ?').get(subId) as any;
  if (!current) fail('Subtask tidak ditemukan.');
  const next = done === undefined ? (current.done === 1 ? 0 : 1) : done ? 1 : 0;
  db.prepare('UPDATE subtasks SET done = ? WHERE id = ?').run(next, subId);
  db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(nowIso(), current.task_id);
  return {
    id: current.id,
    taskId: current.task_id,
    title: current.title,
    done: next === 1,
    position: current.position,
  };
}

export function deleteSubtask(db: DatabaseSync, id: unknown): { ok: true } {
  const subId = requireId(id, 'ID subtask');
  const row = db.prepare('SELECT task_id FROM subtasks WHERE id = ?').get(subId) as
    | { task_id: number }
    | undefined;
  if (!row) fail('Subtask tidak ditemukan.');
  db.prepare('DELETE FROM subtasks WHERE id = ?').run(subId);
  db.prepare('UPDATE tasks SET updated_at = ? WHERE id = ?').run(nowIso(), row.task_id);
  return { ok: true };
}

export function listTags(db: DatabaseSync): Array<{ name: string; count: number }> {
  return plainList<{ name: string; count: number }>(
    db
      .prepare(
        'SELECT tg.name, COUNT(tt.task_id) AS count FROM tags tg LEFT JOIN task_tags tt ON tt.tag_id = tg.id GROUP BY tg.id ORDER BY count DESC, tg.name',
      )
      .all(),
  );
}
