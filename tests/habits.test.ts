import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, openDatabase } from '../electron/db';
import { addDays, todayStr } from '../shared/dates';
import {
  createHabit,
  deleteHabit,
  getHabit,
  listHabits,
  setHabitLog,
  toggleHabit,
  updateHabit,
} from '../electron/services/habits';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lifeos-habits-'));
  openDatabase(path.join(dir, 'lifeos.db'));
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

test('seeded habits are available by default', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habits = listHabits(db);
  assert.equal(habits.length, 5);
  assert.ok(habits.every((habit) => habit.completedDates.length === 0));
});

test('toggling a habit today marks and unmarks it', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habit = createHabit(db, { name: 'Minum air', emoji: '💧', targetPerWeek: 6 });
  const today = todayStr();

  const done = toggleHabit(db, habit.id, today);
  assert.ok(done.completedDates.includes(today));
  assert.equal(done.streak, 1);
  assert.ok(done.consistency7 > 0);

  const undone = toggleHabit(db, habit.id, today);
  assert.ok(!undone.completedDates.includes(today));
  assert.equal(undone.streak, 0);
});

test('recording yesterday keeps a gentle streak', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habit = createHabit(db, { name: 'Jalan kaki' });
  const yesterday = addDays(todayStr(), -1);

  const updated = toggleHabit(db, habit.id, yesterday);
  assert.deepEqual(updated.completedDates, [yesterday]);
  assert.equal(updated.streak, 1);
  assert.ok(updated.weekCount === 0 || updated.weekCount === 1);
});

test('future habit dates are rejected', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habit = createHabit(db, { name: 'Tidur awal' });
  assert.throws(() => toggleHabit(db, habit.id, addDays(todayStr(), 1)), /masa depan/);
  assert.throws(
    () => setHabitLog(db, habit.id, addDays(todayStr(), 2), true),
    /masa depan/,
  );
});

test('setHabitLog is idempotent and can store a note', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habit = createHabit(db, { name: 'Baca' });
  const day = addDays(todayStr(), -2);

  setHabitLog(db, habit.id, day, true, 'Bab 3');
  const habitAfter = setHabitLog(db, habit.id, day, true, 'Bab 3 selesai');

  assert.equal(habitAfter.completedDates.filter((date) => date === day).length, 1);

  const logs = db
    .prepare('SELECT * FROM habit_logs WHERE habit_id = ? AND date = ?')
    .all(habit.id, day) as Array<{ completed: number; note: string }>;
  assert.equal(logs.length, 1);
  assert.equal(logs[0]!.completed, 1);
  assert.equal(logs[0]!.note, 'Bab 3 selesai');
});

test('archiving hides a habit from the active list but keeps its history', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habit = createHabit(db, { name: 'Arsipkan aku' });
  toggleHabit(db, habit.id, todayStr());

  updateHabit(db, habit.id, { archived: true });

  assert.ok(!listHabits(db).some((item) => item.id === habit.id));
  const all = listHabits(db, true);
  const archived = all.find((item) => item.id === habit.id);
  assert.ok(archived);
  assert.equal(archived!.archived, true);
  assert.ok(archived!.completedDates.includes(todayStr()));
});

test('deleting a habit removes its check-ins', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habit = createHabit(db, { name: 'Sementara' });
  toggleHabit(db, habit.id, todayStr());

  deleteHabit(db, habit.id);

  assert.throws(() => getHabit(db, habit.id), /tidak ditemukan/);
  const logs = db.prepare('SELECT COUNT(*) AS c FROM habit_logs WHERE habit_id = ?').get(habit.id) as { c: number };
  assert.equal(Number(logs.c), 0);
});
