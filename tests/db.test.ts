import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, getDbPath, openDatabase, schemaVersion } from '../electron/db';

let dir = '';
let file = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lifeos-db-'));
  file = path.join(dir, 'lifeos.db');
  openDatabase(file);
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

test('migrations create schema version 3 and enable foreign keys', () => {
  assert.equal(schemaVersion(), 3);
  const db = openDatabase(file);
  const fk = db.prepare('PRAGMA foreign_keys').get() as { foreign_keys: number };
  assert.equal(Number(fk.foreign_keys), 1);
  assert.equal(getDbPath(), file);
});

test('seed inserts categories, settings, skills, and habits exactly once', () => {
  let database = openDatabase(file);
  const count = (table: string) =>
    Number((database.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c);

  assert.equal(count('categories'), 7);
  assert.equal(count('habits'), 5);
  assert.equal(count('skills'), 15);
  assert.ok(count('settings') >= 11);

  // Re-opening the same file must not duplicate seeded rows.
  const before = { categories: count('categories'), habits: count('habits'), skills: count('skills') };
  database = openDatabase(file);
  assert.equal(count('categories'), before.categories);
  assert.equal(count('habits'), before.habits);
  assert.equal(count('skills'), before.skills);
});

test('foreign keys cascade from tasks to subtasks and task history', () => {
  const db = openDatabase(file);
  const insert = db
    .prepare("INSERT INTO tasks (title, status, created_at, updated_at) VALUES ('Cascade', 'todo', '2026-01-01T08:00:00', '2026-01-01T08:00:00')")
    .run();
  const taskId = Number(insert.lastInsertRowid);
  db.prepare("INSERT INTO subtasks (task_id, title) VALUES (?, 'Sub')").run(taskId);
  db.prepare("INSERT INTO task_history (task_id, type, message) VALUES (?, 'test', 'created')").run(taskId);

  db.prepare('DELETE FROM tasks WHERE id = ?').run(taskId);

  const subtasks = db.prepare('SELECT COUNT(*) AS c FROM subtasks WHERE task_id = ?').get(taskId) as { c: number };
  const history = db.prepare('SELECT COUNT(*) AS c FROM task_history WHERE task_id = ?').get(taskId) as { c: number };
  assert.equal(Number(subtasks.c), 0);
  assert.equal(Number(history.c), 0);
});
