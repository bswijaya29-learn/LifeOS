import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, openDatabase } from '../electron/db';
import {
  completeTask,
  createTask,
  getTask,
  listTasks,
  rescheduleTask,
  taskHistory,
  updateTask,
} from '../electron/services/tasks';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lifeos-tasks-'));
  openDatabase(path.join(dir, 'lifeos.db'));
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

test('creates a task with tags and subtasks', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, {
    title: 'Tulis laporan',
    description: 'Bagian metodologi',
    priority: 'high',
    estimatedMinutes: 90,
    tags: ['kuliah', 'Laporan'],
    subtasks: [{ title: 'Kumpulkan data' }, { title: 'Tulis ringkasan', done: true }],
  });

  assert.equal(task.title, 'Tulis laporan');
  assert.equal(task.priority, 'high');
  assert.equal(task.status, 'todo');
  assert.deepEqual(task.tags.sort(), ['kuliah', 'Laporan'].sort());
  assert.equal(task.subtasks.length, 2);
  assert.equal(task.subtasks.filter((subtask) => subtask.done).length, 1);
});

test('completing a task records completion and completedAt', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, { title: 'Selesai cepat', estimatedMinutes: 20 });
  const done = completeTask(db, task.id, 25);

  assert.equal(done.status, 'completed');
  assert.equal(done.actualMinutes, 25);
  assert.ok(done.completedAt);
  assert.equal(listTasks(db, { view: 'completed' }).length, 1);
});

test('rescheduling increments history without punishing the user', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, { title: 'Geser deadline', deadline: '2026-01-05T09:00:00' });

  const moved = rescheduleTask(db, task.id, '2026-01-07', 'Ada acara keluarga');

  assert.equal(moved.deadline, '2026-01-07');
  assert.equal(moved.rescheduleCount, 1);
  const history = taskHistory(db, task.id);
  const entry = history.find((item) => item.type === 'rescheduled');
  assert.ok(entry);
  assert.match(entry.message, /2026-01-05/);
  assert.match(entry.message, /Ada acara keluarga/);
});

test('rescheduling a completed task reopens it', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, { title: 'Sudah selesai', deadline: '2026-01-05' });
  completeTask(db, task.id);

  const moved = rescheduleTask(db, task.id, '2026-01-09');

  assert.equal(moved.status, 'todo');
  assert.equal(moved.completedAt, null);
  assert.equal(moved.rescheduleCount, 1);
});

test('weekly recurring task creates the next occurrence on completion', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, {
    title: 'Review mingguan',
    deadline: '2026-01-05T09:00:00',
    recurrence: 'weekly',
    estimatedMinutes: 30,
    tags: ['rutin'],
  });

  const done = completeTask(db, task.id);
  const all = listTasks(db, { limit: 100, includeArchived: true });
  const next = all.find((item) => item.recurrenceSourceId === task.id);

  assert.equal(done.status, 'completed');
  assert.ok(next, 'next occurrence should exist');
  assert.equal(next!.status, 'todo');
  assert.equal(next!.deadline?.slice(0, 10), '2026-01-12');
  assert.deepEqual(next!.tags, ['rutin']);
  assert.equal(next!.recurrence, 'weekly');

  // Completing the original again must not create a duplicate.
  updateTask(db, task.id, { status: 'todo' });
  completeTask(db, task.id);
  const again = listTasks(db, { limit: 100, includeArchived: true }).filter(
    (item) => item.recurrenceSourceId === task.id,
  );
  assert.equal(again.length, 1);
});

test('monthly recurrence advances by one month', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, {
    title: 'Bayar langganan',
    deadline: '2026-01-31',
    recurrence: 'monthly',
  });

  completeTask(db, task.id);
  const next = listTasks(db, { limit: 100 }).find((item) => item.recurrenceSourceId === task.id);

  assert.ok(next);
  assert.equal(next!.deadline?.slice(0, 10), '2026-02-28');
});

test('today, upcoming, and overdue views filter correctly', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  createTask(db, { title: 'Lewat', deadline: '2020-01-01' });
  createTask(db, { title: 'Masa depan', deadline: '2099-01-01' });
  createTask(db, { title: 'Tanpa tenggat' });

  assert.equal(listTasks(db, { view: 'overdue' }).length, 1);
  assert.equal(listTasks(db, { view: 'upcoming' }).length, 1);
  assert.equal(listTasks(db, { view: 'all' }).length, 3);
  assert.equal(getTask(db, listTasks(db, { view: 'overdue' })[0]!.id).title, 'Lewat');
});
