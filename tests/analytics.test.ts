import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, openDatabase } from '../electron/db';
import { addDays, todayStr } from '../shared/dates';
import { createActivity } from '../electron/services/activities';
import { getRangeAnalytics, getMonthlyAnalytics } from '../electron/services/analytics';
import { completeTask, createTask } from '../electron/services/tasks';
import { createHabit, toggleHabit } from '../electron/services/habits';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lifeos-analytics-'));
  openDatabase(path.join(dir, 'lifeos.db'));
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

test('range analytics aggregates activities, tasks, and plan vs actual', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const today = todayStr();
  const yesterday = addDays(today, -1);

  createActivity(db, {
    name: 'Belajar basis data',
    classification: 'study',
    startAt: `${today}T08:00:00`,
    durationMinutes: 60,
  });
  createActivity(db, {
    name: 'Menulis kode',
    classification: 'productive',
    startAt: `${today}T10:00:00`,
    durationMinutes: 120,
  });
  createActivity(db, {
    name: 'Nonton',
    classification: 'leisure',
    startAt: `${yesterday}T20:00:00`,
    durationMinutes: 30,
  });

  const task = createTask(db, {
    title: 'Tugas dengan estimasi',
    estimatedMinutes: 100,
    deadline: `${today}T15:00:00`,
  });
  completeTask(db, task.id, 150);

  const range = getRangeAnalytics(db, addDays(today, -6), today);

  assert.equal(range.days.length, 7);
  assert.equal(range.totals.productiveMinutes, 180);
  assert.equal(range.totals.studyMinutes, 60);
  assert.equal(range.totals.leisureMinutes, 30);
  assert.equal(range.totals.trackedMinutes, 210);
  assert.equal(range.totals.completedTasks, 1);
  assert.equal(range.totals.avgProductiveMinutes, Math.round(180 / 7));
  assert.equal(range.bestDay?.date, today);
  assert.equal(range.plannedVsActual.plannedMinutes, 100);
  assert.equal(range.plannedVsActual.actualMinutes, 150);
  assert.equal(range.plannedVsActual.ratio, 1.5);

  const todaySeries = range.days.find((day) => day.date === today)!;
  assert.equal(todaySeries.productiveMinutes, 180);
  assert.equal(todaySeries.completedTasks, 1);
  assert.equal(todaySeries.plannedMinutes, 100);

  const studyBucket = range.timeDistribution.find((item) => item.classification === 'study');
  assert.equal(studyBucket?.minutes, 60);
  assert.equal(range.topActivities[0]?.name, 'Menulis kode');
});

test('habit consistency is calculated over possible check-in days', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const habit = createHabit(db, { name: 'Konsisten' });
  toggleHabit(db, habit.id, todayStr());

  const range = getRangeAnalytics(db, addDays(todayStr(), -6), todayStr());

  assert.ok(range.habitConsistency.possible > 0);
  assert.ok(range.habitConsistency.completed >= 1);
  assert.ok(range.habitConsistency.rate > 0);
});

test('analytics rejects an inverted date range', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  assert.throws(
    () => getRangeAnalytics(db, '2026-06-10', '2026-06-01'),
    /Rentang analitik tidak valid/,
  );
});

test('monthly analytics includes learning, projects, and task status', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const month = todayStr().slice(0, 7);
  createTask(db, { title: 'Tugas bulan ini', deadline: todayStr() });

  const monthly = getMonthlyAnalytics(db, month);

  assert.equal(monthly.month, month);
  assert.ok(monthly.range.days.length >= 28);
  assert.ok(monthly.taskStatus.some((row) => row.status === 'todo' && row.count >= 1));
  assert.equal(typeof monthly.learning.studyHours, 'number');
  assert.equal(typeof monthly.projects.avgProgress, 'number');
});
