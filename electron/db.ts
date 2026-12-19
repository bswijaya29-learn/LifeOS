import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

let db: DatabaseSync | null = null;
let currentPath = '';

export function getDb(): DatabaseSync {
  if (!db) throw new Error('Database belum dibuka.');
  return db;
}

export function getDbPath(): string {
  return currentPath;
}

export function isDbOpen(): boolean {
  return db !== null;
}

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const migrations: Migration[] = [
  {
    version: 1,
    name: 'core',
    sql: `
      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE TABLE categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        color TEXT NOT NULL DEFAULT '#6366f1',
        position INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        priority TEXT NOT NULL DEFAULT 'medium'
          CHECK (priority IN ('critical','high','medium','low')),
        status TEXT NOT NULL DEFAULT 'todo'
          CHECK (status IN ('backlog','todo','in_progress','completed')),
        deadline TEXT,
        estimated_minutes INTEGER NOT NULL DEFAULT 0,
        actual_minutes INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        recurrence TEXT NOT NULL DEFAULT 'none'
          CHECK (recurrence IN ('none','daily','weekly','monthly')),
        recurrence_source_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
        reschedule_count INTEGER NOT NULL DEFAULT 0,
        archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        completed_at TEXT
      );
      CREATE INDEX idx_tasks_status ON tasks(status);
      CREATE INDEX idx_tasks_deadline ON tasks(deadline);

      CREATE TABLE subtasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );
      CREATE INDEX idx_subtasks_task ON subtasks(task_id);

      CREATE TABLE tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE COLLATE NOCASE
      );

      CREATE TABLE task_tags (
        task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (task_id, tag_id)
      );

      CREATE TABLE task_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        message TEXT NOT NULL,
        from_value TEXT,
        to_value TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );
      CREATE INDEX idx_task_history_task ON task_history(task_id, created_at);

      CREATE TABLE activities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        classification TEXT NOT NULL DEFAULT 'productive'
          CHECK (classification IN ('productive','study','break','leisure','personal')),
        start_at TEXT NOT NULL,
        end_at TEXT,
        duration_seconds INTEGER NOT NULL DEFAULT 0,
        description TEXT NOT NULL DEFAULT '',
        task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
        source TEXT NOT NULL DEFAULT 'manual'
          CHECK (source IN ('manual','timer','focus','import')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );
      CREATE INDEX idx_activities_start ON activities(start_at);
      CREATE INDEX idx_activities_classification ON activities(classification);

      CREATE TABLE focus_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
        mode TEXT NOT NULL CHECK (mode IN ('pomodoro','custom','short_break','long_break','free')),
        planned_seconds INTEGER NOT NULL DEFAULT 0,
        actual_seconds INTEGER NOT NULL DEFAULT 0,
        completed INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        started_at TEXT NOT NULL,
        ended_at TEXT NOT NULL,
        activity_id INTEGER REFERENCES activities(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );
      CREATE INDEX idx_focus_started ON focus_sessions(started_at);

      CREATE TABLE active_timer (
        id TEXT PRIMARY KEY CHECK (id = 'activity'),
        name TEXT NOT NULL,
        category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
        classification TEXT NOT NULL DEFAULT 'productive',
        task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
        description TEXT NOT NULL DEFAULT '',
        started_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );

      CREATE TABLE active_focus (
        id TEXT PRIMARY KEY CHECK (id = 'focus'),
        mode TEXT NOT NULL,
        task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
        planned_seconds INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        started_at TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );
    `,
  },
  {
    version: 2,
    name: 'personal-development',
    sql: `
      CREATE TABLE projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT '',
        start_date TEXT,
        target_date TEXT,
        status TEXT NOT NULL DEFAULT 'planning'
          CHECK (status IN ('planning','active','paused','completed','archived')),
        tech_stack TEXT NOT NULL DEFAULT '',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );

      CREATE TABLE milestones (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        due_date TEXT,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending','in_progress','completed')),
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );
      CREATE INDEX idx_milestones_project ON milestones(project_id);

      CREATE TABLE courses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        code TEXT NOT NULL DEFAULT '',
        lecturer TEXT NOT NULL DEFAULT '',
        semester TEXT NOT NULL DEFAULT '',
        color TEXT NOT NULL DEFAULT '#6366f1',
        schedule_json TEXT NOT NULL DEFAULT '[]',
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );

      CREATE TABLE course_materials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        studied_on TEXT NOT NULL,
        understanding INTEGER NOT NULL DEFAULT 3 CHECK (understanding BETWEEN 0 AND 5),
        study_minutes INTEGER NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );

      CREATE TABLE skills (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        roadmap TEXT NOT NULL DEFAULT 'Umum',
        name TEXT NOT NULL,
        current_level INTEGER NOT NULL DEFAULT 0 CHECK (current_level BETWEEN 0 AND 5),
        target_level INTEGER NOT NULL DEFAULT 5 CHECK (target_level BETWEEN 0 AND 5),
        progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent BETWEEN 0 AND 100),
        study_hours REAL NOT NULL DEFAULT 0,
        notes TEXT NOT NULL DEFAULT '',
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );

      CREATE TABLE skill_resources (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        url TEXT NOT NULL DEFAULT '',
        kind TEXT NOT NULL DEFAULT 'link'
      );

      CREATE TABLE skill_tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        completed_at TEXT
      );

      CREATE TABLE habits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        emoji TEXT NOT NULL DEFAULT '✅',
        target_per_week INTEGER NOT NULL DEFAULT 7,
        archived INTEGER NOT NULL DEFAULT 0,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );

      CREATE TABLE habit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
        date TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 1,
        note TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        UNIQUE (habit_id, date)
      );
      CREATE INDEX idx_habit_logs_date ON habit_logs(date);

      CREATE TABLE events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        type TEXT NOT NULL DEFAULT 'personal'
          CHECK (type IN ('class','study','task','break','personal','other')),
        start_at TEXT NOT NULL,
        end_at TEXT NOT NULL,
        all_day INTEGER NOT NULL DEFAULT 0,
        recurrence TEXT NOT NULL DEFAULT 'none'
          CHECK (recurrence IN ('none','daily','weekly','monthly')),
        recurrence_end TEXT,
        course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL,
        task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
        color TEXT NOT NULL DEFAULT '#6366f1',
        location TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime'))
      );
      CREATE INDEX idx_events_start ON events(start_at);

      CREATE TABLE reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL CHECK (type IN ('daily','weekly')),
        period_start TEXT NOT NULL,
        period_end TEXT NOT NULL,
        payload_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%S','now','localtime')),
        UNIQUE (type, period_start)
      );

      CREATE TABLE daily_targets (
        date TEXT PRIMARY KEY,
        study_minutes INTEGER,
        tasks_target INTEGER,
        habit_target_pct INTEGER,
        note TEXT NOT NULL DEFAULT ''
      );

      ALTER TABLE tasks ADD COLUMN course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL;
      ALTER TABLE tasks ADD COLUMN project_id INTEGER REFERENCES projects(id) ON DELETE SET NULL;

      ALTER TABLE activities ADD COLUMN course_id INTEGER REFERENCES courses(id) ON DELETE SET NULL;
      ALTER TABLE activities ADD COLUMN skill_id INTEGER REFERENCES skills(id) ON DELETE SET NULL;

      CREATE INDEX idx_tasks_course ON tasks(course_id);
      CREATE INDEX idx_tasks_project ON tasks(project_id);
      CREATE INDEX idx_activities_course ON activities(course_id);
      CREATE INDEX idx_activities_skill ON activities(skill_id);
      CREATE INDEX idx_activities_task ON activities(task_id);
    `,
  },
  {
    version: 3,
    name: 'reporting-indexes',
    sql: `
      CREATE INDEX idx_tasks_completed_at ON tasks(completed_at);
      CREATE INDEX idx_tasks_created_at ON tasks(created_at);
      CREATE INDEX idx_activities_day ON activities(substr(start_at,1,10));
      CREATE INDEX idx_focus_day ON focus_sessions(substr(started_at,1,10));
      CREATE INDEX idx_habit_logs_habit ON habit_logs(habit_id, date);
      CREATE INDEX idx_events_recurrence ON events(recurrence, start_at);
    `,
  },
];

export function migrate(database: DatabaseSync): void {
  database.exec('PRAGMA foreign_keys = ON;');
  const row = database.prepare('PRAGMA user_version').get() as { user_version?: number } | undefined;
  let version = Number(row?.user_version ?? 0);

  for (const migration of migrations) {
    if (migration.version <= version) continue;
    database.exec('BEGIN IMMEDIATE');
    try {
      database.exec(migration.sql);
      database.exec(`PRAGMA user_version = ${migration.version}`);
      database.exec('COMMIT');
      version = migration.version;
    } catch (error) {
      try {
        database.exec('ROLLBACK');
      } catch {
        /* ignore */
      }
      throw new Error(
        `Migrasi database #${migration.version} (${migration.name}) gagal: ${(error as Error).message}`,
      );
    }
  }
}

export const DEFAULT_SETTINGS: Record<string, string> = {
  profileName: 'Jay',
  theme: 'dark',
  dailyStudyTargetMinutes: '120',
  dailyTasksTarget: '3',
  habitTargetPct: '70',
  dayCapacityMinutes: '480',
  restartAfterDays: '3',
  weekStartsOn: '1',
  notifications: 'true',
  focusPomodoroMinutes: '25',
  focusShortBreakMinutes: '5',
  focusLongBreakMinutes: '15',
};

const CATEGORIES: Array<[string, string]> = [
  ['Akademik', '#818cf8'],
  ['Programming', '#22d3ee'],
  ['Data Engineering', '#a78bfa'],
  ['Competition & Hackathon', '#fbbf24'],
  ['Personal Development', '#34d399'],
  ['Health & Fitness', '#f472b6'],
  ['Personal Life', '#94a3b8'],
];

const SKILLS: Array<[string, string]> = [
  ['Data Engineering', 'Python'],
  ['Data Engineering', 'SQL'],
  ['Data Engineering', 'Database Design'],
  ['Data Engineering', 'Data Structures & Algorithms'],
  ['Data Engineering', 'ETL / ELT'],
  ['Data Engineering', 'Data Pipeline'],
  ['Data Engineering', 'Apache Airflow'],
  ['Data Engineering', 'Docker'],
  ['Data Engineering', 'Cloud Fundamentals'],
  ['Data Engineering', 'Data Warehouse'],
  ['Problem Solving', 'Basic Logic'],
  ['Problem Solving', 'Mathematics'],
  ['Problem Solving', 'Algorithmic Thinking'],
  ['Problem Solving', 'Competitive Programming'],
  ['Problem Solving', 'System Design'],
];

const HABITS: Array<[string, string, string]> = [
  ['Belajar programming', 'Minimal 25 menit belajar atau menulis kode.', '💻'],
  ['Membaca buku', 'Baca minimal 5 halaman.', '📖'],
  ['Latihan problem solving', 'Satu soal atau satu latihan logika.', '🧩'],
  ['Olahraga', 'Gerak minimal 15 menit.', '🏃'],
  ['Tidur tepat waktu', 'Matikan layar sesuai target tidur.', '🌙'],
];

export function seed(database: DatabaseSync): void {
  const insertSetting = database.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) insertSetting.run(key, value);

  const insertCategory = database.prepare(
    'INSERT OR IGNORE INTO categories (name, color, position) VALUES (?, ?, ?)',
  );
  CATEGORIES.forEach(([name, color], index) => insertCategory.run(name, color, index));

  const seeded = database.prepare("SELECT value FROM settings WHERE key = 'seedVersion'").get() as
    | { value: string }
    | undefined;
  if (seeded?.value === '1') return;

  database.exec('BEGIN IMMEDIATE');
  try {
    const skillCount = database.prepare('SELECT COUNT(*) AS c FROM skills').get() as { c: number };
    if (Number(skillCount.c) === 0) {
      const insertSkill = database.prepare(
        'INSERT INTO skills (roadmap, name, position) VALUES (?, ?, ?)',
      );
      SKILLS.forEach(([roadmap, name], index) => insertSkill.run(roadmap, name, index));
    }

    const habitCount = database.prepare('SELECT COUNT(*) AS c FROM habits').get() as { c: number };
    if (Number(habitCount.c) === 0) {
      const insertHabit = database.prepare(
        'INSERT INTO habits (name, description, emoji, target_per_week, position) VALUES (?, ?, ?, ?, ?)',
      );
      HABITS.forEach(([name, description, emoji], index) =>
        insertHabit.run(name, description, emoji, 7, index),
      );
    }

    database
      .prepare("INSERT INTO settings (key, value) VALUES ('seedVersion', '1') ON CONFLICT(key) DO UPDATE SET value = '1'")
      .run();
    database.exec('COMMIT');
  } catch (error) {
    try {
      database.exec('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw error;
  }
}

export function openDatabase(file: string): DatabaseSync {
  closeDatabase();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const database = new DatabaseSync(file);
  database.exec('PRAGMA journal_mode = WAL;');
  database.exec('PRAGMA foreign_keys = ON;');
  database.exec('PRAGMA busy_timeout = 5000;');
  database.exec('PRAGMA synchronous = NORMAL;');
  migrate(database);
  seed(database);
  db = database;
  currentPath = file;
  return database;
}

export function closeDatabase(): void {
  if (db) {
    try {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
    } catch {
      /* ignore */
    }
    try {
      db.close();
    } catch {
      /* ignore */
    }
  }
  db = null;
  currentPath = '';
}

export function schemaVersion(): number {
  const row = getDb().prepare('PRAGMA user_version').get() as { user_version?: number } | undefined;
  return Number(row?.user_version ?? 0);
}
