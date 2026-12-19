import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, openDatabase } from '../electron/db';
import { createTask, getTask } from '../electron/services/tasks';
import {
  cancelFocus,
  deleteFocusSession,
  finishFocus,
  focusTotals,
  getActiveFocus,
  listFocusSessions,
  startFocus,
} from '../electron/services/focus';
import { listActivities } from '../electron/services/activities';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lifeos-focus-'));
  openDatabase(path.join(dir, 'lifeos.db'));
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

test('pomodoro session creates an activity and adds actual time to its task', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, { title: 'Belajar SQL', estimatedMinutes: 25 });

  const active = startFocus(db, { mode: 'pomodoro', taskId: task.id, notes: 'Window function' });
  assert.equal(active.plannedSeconds, 25 * 60);
  assert.equal(active.taskTitle, 'Belajar SQL');

  const result = finishFocus(db, { actualSeconds: 25 * 60, completed: true });

  assert.equal(result.session.completed, true);
  assert.equal(result.session.actualSeconds, 25 * 60);
  assert.equal(result.session.mode, 'pomodoro');
  assert.ok(result.activityId);
  assert.equal(getActiveFocus(db), null);

  const activity = listActivities(db)[0]!;
  assert.equal(activity.classification, 'productive');
  assert.equal(activity.source, 'focus');
  assert.equal(activity.taskId, task.id);
  assert.equal(getTask(db, task.id).actualMinutes, 25);
});

test('break sessions are classified as break and do not change task actual minutes', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const task = createTask(db, { title: 'Kerja', estimatedMinutes: 50 });
  startFocus(db, { mode: 'short_break', taskId: task.id });

  const result = finishFocus(db, { actualSeconds: 5 * 60, completed: true });

  assert.equal(result.session.completed, true);
  const activity = listActivities(db)[0]!;
  assert.equal(activity.classification, 'break');
  assert.equal(getTask(db, task.id).actualMinutes, 0);
});

test('free focus stops when the user decides and is recorded honestly', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  startFocus(db, { mode: 'free' });
  const result = finishFocus(db, { actualSeconds: 13 * 60 + 20, completed: true, notes: 'Cukup' });

  assert.equal(result.session.plannedSeconds, 0);
  assert.equal(result.session.completed, true);
  assert.equal(result.session.notes, 'Cukup');
});

test('cancel removes the active session without creating history', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  startFocus(db, { mode: 'custom', plannedMinutes: 45 });
  assert.equal(getActiveFocus(db)?.plannedSeconds, 45 * 60);

  cancelFocus(db);

  assert.equal(getActiveFocus(db), null);
  assert.equal(listFocusSessions(db).length, 0);
  assert.equal(listActivities(db).length, 0);
});

test('cannot start two focus sessions at once', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  startFocus(db, { mode: 'pomodoro' });
  assert.throws(() => startFocus(db, { mode: 'free' }), /Sudah ada focus session/);
});

test('focus totals count sessions, completions, and today time', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  startFocus(db, { mode: 'custom', plannedMinutes: 20 });
  finishFocus(db, { actualSeconds: 20 * 60, completed: true });
  startFocus(db, { mode: 'custom', plannedMinutes: 30 });
  finishFocus(db, { actualSeconds: 12 * 60, completed: false });

  const totals = focusTotals(db);
  assert.equal(totals.sessions, 2);
  assert.equal(totals.completedSessions, 1);
  assert.equal(totals.actualSeconds, 32 * 60);
  assert.equal(totals.todaySeconds, 32 * 60);
});

test('deleting a focus session also deletes its automatic activity', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  startFocus(db, { mode: 'custom', plannedMinutes: 10 });
  const result = finishFocus(db, { actualSeconds: 10 * 60 });
  assert.equal(listActivities(db).length, 1);

  deleteFocusSession(db, result.session.id);
  assert.equal(listFocusSessions(db).length, 0);
  assert.equal(listActivities(db).length, 0);
});
