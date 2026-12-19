import type { DatabaseSync } from 'node:sqlite';
import { buildDaySeries } from './analytics';
import { seed } from '../db';
import { addDays, todayStr } from '../../shared/dates';

/** Tables in dependency order (parents first). */
export const DATA_TABLES = [
  'settings',
  'categories',
  'courses',
  'projects',
  'skills',
  'habits',
  'tags',
  'tasks',
  'subtasks',
  'task_tags',
  'task_history',
  'activities',
  'focus_sessions',
  'active_timer',
  'active_focus',
  'milestones',
  'course_materials',
  'skill_resources',
  'skill_tasks',
  'habit_logs',
  'events',
  'reviews',
  'daily_targets',
] as const;

export const USER_TABLES = DATA_TABLES.filter(
  (table) => table !== 'settings' && table !== 'categories',
) as string[];

export interface ExportPayload {
  meta: {
    app: 'LifeOS';
    version: 1;
    schemaVersion: number;
    exportedAt: string;
  };
  data: Record<string, Record<string, unknown>[]>;
}

export function buildExport(db: DatabaseSync, schemaVersion: number): ExportPayload {
  const data: Record<string, Record<string, unknown>[]> = {};
  for (const table of DATA_TABLES) {
    data[table] = (
      db.prepare(`SELECT * FROM ${table}`).all() as unknown as Record<string, unknown>[]
    ).map((row) => ({ ...row }));
  }
  return {
    meta: {
      app: 'LifeOS',
      version: 1,
      schemaVersion,
      exportedAt: new Date().toISOString(),
    },
    data,
  };
}

function tableColumns(db: DatabaseSync, table: string): string[] {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return rows.map((row) => row.name);
}

export function importExport(db: DatabaseSync, payload: unknown): Record<string, number> {
  if (!payload || typeof payload !== 'object') throw new Error('File backup tidak valid.');
  const data = payload as Partial<ExportPayload>;
  if (!data.meta || data.meta.app !== 'LifeOS') {
    throw new Error('File bukan hasil export LifeOS.');
  }
  if (!data.data || typeof data.data !== 'object') throw new Error('Struktur data tidak valid.');

  const imported: Record<string, number> = {};
  const existingTables = new Set(
    (
      db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        .all() as Array<{ name: string }>
    ).map((row) => row.name),
  );

  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of [...DATA_TABLES].reverse()) {
      if (table === 'settings' || table === 'categories') continue;
      if (existingTables.has(table)) db.prepare(`DELETE FROM ${table}`).run();
    }
    db.prepare('DELETE FROM tasks').run();
    db.prepare('DELETE FROM tags').run();

    for (const table of DATA_TABLES) {
      const rows = data.data[table];
      if (!Array.isArray(rows)) continue;
      const columns = new Set(tableColumns(db, table));
      let count = 0;
      for (const raw of rows) {
        if (!raw || typeof raw !== 'object') continue;
        const entries = Object.entries(raw as Record<string, unknown>).filter(([key]) =>
          columns.has(key),
        );
        if (entries.length === 0) continue;
        const sql = `INSERT OR REPLACE INTO ${table} (${entries.map(([key]) => key).join(', ')}) VALUES (${entries.map(() => '?').join(', ')})`;
        db.prepare(sql).run(
          ...entries.map(([, value]) => {
            if (value === undefined) return null;
            if (typeof value === 'boolean') return value ? 1 : 0;
            return value as string | number | null;
          }),
        );
        count += 1;
      }
      imported[table] = count;
    }

    const violations = db.prepare('PRAGMA foreign_key_check').all();
    if (violations.length > 0) {
      throw new Error(`Data impor melanggar relasi database (${violations.length} baris).`);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }

  seed(db);
  return imported;
}

export function resetUserData(db: DatabaseSync): void {
  db.exec('PRAGMA foreign_keys = OFF');
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const table of [...USER_TABLES].reverse()) {
      db.prepare(`DELETE FROM ${table}`).run();
    }
    db.exec("DELETE FROM sqlite_sequence WHERE name NOT IN ('categories')");
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export function toCsv(rows: Array<Record<string, unknown>>, columns: string[]): string {
  const header = columns.map(csvEscape).join(',');
  const body = rows
    .map((row) => columns.map((column) => csvEscape(row[column])).join(','))
    .join('\n');
  return `${header}\n${body}${body ? '\n' : ''}`;
}

export function buildCsvFiles(db: DatabaseSync): Record<string, string> {
  const files: Record<string, string> = {};

  const tasks = db
    .prepare(
      `SELECT t.id, t.title, c.name AS category, t.priority, t.status, t.deadline,
              t.estimated_minutes, t.actual_minutes, p.name AS project, co.name AS course,
              t.recurrence, t.reschedule_count, t.created_at, t.completed_at
       FROM tasks t
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN projects p ON p.id = t.project_id
       LEFT JOIN courses co ON co.id = t.course_id
       ORDER BY t.id`,
    )
    .all() as Array<Record<string, unknown>>;
  files['tasks.csv'] = toCsv(tasks, [
    'id',
    'title',
    'category',
    'priority',
    'status',
    'deadline',
    'estimated_minutes',
    'actual_minutes',
    'project',
    'course',
    'recurrence',
    'reschedule_count',
    'created_at',
    'completed_at',
  ]);

  const activities = db
    .prepare(
      `SELECT a.id, a.name, c.name AS category, a.classification, a.start_at, a.end_at,
              ROUND(a.duration_seconds / 60.0, 1) AS duration_minutes, t.title AS task,
              co.name AS course, s.name AS skill, a.source, a.description
       FROM activities a
       LEFT JOIN categories c ON c.id = a.category_id
       LEFT JOIN tasks t ON t.id = a.task_id
       LEFT JOIN courses co ON co.id = a.course_id
       LEFT JOIN skills s ON s.id = a.skill_id
       ORDER BY a.start_at`,
    )
    .all() as Array<Record<string, unknown>>;
  files['activities.csv'] = toCsv(activities, [
    'id',
    'name',
    'category',
    'classification',
    'start_at',
    'end_at',
    'duration_minutes',
    'task',
    'course',
    'skill',
    'source',
    'description',
  ]);

  const sessions = db
    .prepare(
      `SELECT fs.id, t.title AS task, fs.mode, fs.planned_seconds, fs.actual_seconds,
              fs.completed, fs.started_at, fs.ended_at, fs.notes
       FROM focus_sessions fs LEFT JOIN tasks t ON t.id = fs.task_id ORDER BY fs.started_at`,
    )
    .all() as Array<Record<string, unknown>>;
  files['focus_sessions.csv'] = toCsv(sessions, [
    'id',
    'task',
    'mode',
    'planned_seconds',
    'actual_seconds',
    'completed',
    'started_at',
    'ended_at',
    'notes',
  ]);

  const habits = db.prepare('SELECT * FROM habits ORDER BY id').all() as Array<
    Record<string, unknown>
  >;
  files['habits.csv'] = toCsv(habits, [
    'id',
    'name',
    'description',
    'emoji',
    'target_per_week',
    'archived',
    'created_at',
  ]);

  const habitLogs = db
    .prepare(
      `SELECT hl.habit_id, h.name AS habit, hl.date, hl.completed, hl.note
       FROM habit_logs hl JOIN habits h ON h.id = hl.habit_id ORDER BY hl.date`,
    )
    .all() as Array<Record<string, unknown>>;
  files['habit_logs.csv'] = toCsv(habitLogs, ['habit_id', 'habit', 'date', 'completed', 'note']);

  const days = buildDaySeries(db, addDays(todayStr(), -89), todayStr());
  files['daily_summary.csv'] = toCsv(
    days as unknown as Array<Record<string, unknown>>,
    [
      'date',
      'productiveMinutes',
      'studyMinutes',
      'breakMinutes',
      'leisureMinutes',
      'personalMinutes',
      'completedTasks',
      'habitRate',
      'plannedMinutes',
      'focusMinutes',
    ],
  );

  return files;
}
