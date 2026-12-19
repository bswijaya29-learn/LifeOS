import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, openDatabase } from '../electron/db';
import {
  buildCsvFiles,
  buildExport,
  importExport,
  resetUserData,
  toCsv,
} from '../electron/services/data';
import { createTask, getTask, listTasks } from '../electron/services/tasks';
import { createActivity, listActivities } from '../electron/services/activities';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lifeos-data-'));
  openDatabase(path.join(dir, 'lifeos.db'));
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

test('CSV escaping handles commas, quotes, newlines, and nulls', () => {
  const csv = toCsv(
    [{ name: 'Biasa', note: 'a,b', quote: 'kata "penting"', line: 'baris\nbaru', empty: null }],
    ['name', 'note', 'quote', 'line', 'empty'],
  );

  assert.equal(
    csv,
    'name,note,quote,line,empty\nBiasa,"a,b","kata ""penting""","baris\nbaru",\n',
  );
});

test('CSV export produces the expected files with headers', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  createTask(db, { title: 'Tugas CSV', estimatedMinutes: 30 });
  createActivity(db, {
    name: 'Aktivitas CSV',
    startAt: '2026-01-05T08:00:00',
    durationMinutes: 45,
  });

  const files = buildCsvFiles(db);

  assert.ok(files['tasks.csv']?.startsWith('id,title,category'));
  assert.ok(files['activities.csv']?.startsWith('id,name,category'));
  assert.ok(files['habits.csv']?.includes('target_per_week'));
  assert.ok(files['habit_logs.csv']?.startsWith('habit_id,habit,date'));
  assert.ok(files['daily_summary.csv']?.startsWith('date,productiveMinutes'));
  assert.ok(files['tasks.csv']?.includes('Tugas CSV'));
});

test('JSON export and import round-trip restores tasks, tags, activities, and habits', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, {
    title: 'Round trip',
    estimatedMinutes: 60,
    tags: ['penting', 'rumah'],
    subtasks: [{ title: 'Langkah satu' }],
  });
  createActivity(db, {
    name: 'Aktivitas round trip',
    classification: 'study',
    startAt: '2026-01-06T09:00:00',
    durationMinutes: 25,
  });
  db.prepare("INSERT INTO habit_logs (habit_id, date, completed) VALUES ((SELECT id FROM habits LIMIT 1), '2026-01-06', 1)").run();

  const payload = buildExport(db, 3);
  resetUserData(db);

  assert.equal(listTasks(db, { limit: 100 }).length, 0);
  assert.equal(listActivities(db).length, 0);
  assert.equal(
    Number((db.prepare('SELECT COUNT(*) AS c FROM categories').get() as { c: number }).c),
    7,
    'reset keeps seeded categories',
  );

  const imported = importExport(db, payload);

  assert.ok((imported.tasks ?? 0) >= 1);
  const restored = getTask(db, task.id);
  assert.equal(restored.title, 'Round trip');
  assert.deepEqual(restored.tags.sort(), ['penting', 'rumah'].sort());
  assert.equal(restored.subtasks.length, 1);
  assert.equal(listActivities(db).length, 1);

  const logs = db.prepare('SELECT COUNT(*) AS c FROM habit_logs').get() as { c: number };
  assert.ok(Number(logs.c) >= 1);
});

test('import rejects files that are not LifeOS exports', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  assert.throws(() => importExport(db, { foo: 'bar' }), /bukan hasil export LifeOS/);
  assert.throws(() => importExport(db, null), /tidak valid/);
});

test('reset clears user tables but keeps settings and categories', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  createTask(db, { title: 'Hilang' });
  db.prepare("INSERT INTO events (title, type, start_at, end_at) VALUES ('Kelas', 'class', '2026-01-05T08:00:00', '2026-01-05T10:00:00')").run();

  resetUserData(db);

  assert.equal(listTasks(db, { limit: 100 }).length, 0);
  assert.equal(
    Number((db.prepare('SELECT COUNT(*) AS c FROM events').get() as { c: number }).c),
    0,
  );
  assert.equal(
    Number((db.prepare('SELECT COUNT(*) AS c FROM categories').get() as { c: number }).c),
    7,
  );
  assert.equal(
    (db.prepare("SELECT value FROM settings WHERE key = 'seedVersion'").get() as { value: string }).value,
    '1',
  );

  // Seed can be safely re-run after reset without duplicating categories.
  db.exec('DELETE FROM settings');
  const reopened = openDatabase(path.join(dir, 'lifeos.db'));
  assert.ok(
    Number((reopened.prepare('SELECT COUNT(*) AS c FROM settings').get() as { c: number }).c) > 0,
  );
  assert.equal(
    Number((reopened.prepare('SELECT COUNT(*) AS c FROM categories').get() as { c: number }).c),
    7,
  );
});
