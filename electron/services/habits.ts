import type { DatabaseSync } from 'node:sqlite';
import type { Habit, HabitInput } from '../../shared/types';
import {
  addDays,
  dateValid,
  diffDays,
  nowIso,
  todayStr,
} from '../../shared/dates';
import {
  asInt,
  fail,
  getSettings,
  optionalString,
  requireId,
  requireString,
} from '../lib/util';

interface HabitRow {
  id: number;
  name: string;
  description: string;
  emoji: string;
  target_per_week: number;
  archived: number;
  position: number;
  created_at: string;
}

function dayWindow(days: number): { from: string; to: string } {
  const to = todayStr();
  return { from: addDays(to, -(days - 1)), to };
}

function streakFor(dates: Set<string>): number {
  let cursor = todayStr();
  if (!dates.has(cursor)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (dates.has(cursor) && streak < 3650) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function consistency(dates: Set<string>, createdDate: string, windowDays: number): number {
  const { from, to } = dayWindow(windowDays);
  const start = createdDate > from ? createdDate : from;
  const possible = diffDays(start, to) + 1;
  if (possible <= 0) return 0;
  let count = 0;
  for (const date of dates) if (date >= start && date <= to) count += 1;
  return Math.round((count / possible) * 100);
}

export function listHabits(db: DatabaseSync, includeArchived = false): Habit[] {
  const rows = db
    .prepare(
      `SELECT * FROM habits ${includeArchived ? '' : 'WHERE archived = 0'} ORDER BY position, id`,
    )
    .all() as unknown as HabitRow[];
  if (rows.length === 0) return [];

  const { from } = dayWindow(120);
  const logs = db
    .prepare('SELECT habit_id, date FROM habit_logs WHERE completed = 1 AND date >= ?')
    .all(from) as Array<{ habit_id: number; date: string }>;
  const byHabit = new Map<number, Set<string>>();
  for (const log of logs) {
    if (!byHabit.has(log.habit_id)) byHabit.set(log.habit_id, new Set());
    byHabit.get(log.habit_id)!.add(log.date);
  }

  const { weekStartsOn } = getSettings(db);
  const today = todayStr();
  const weekday = (new Date(`${today}T00:00:00`).getDay() + 6) % 7;
  const weekStart = addDays(today, -((weekday - (weekStartsOn === 0 ? 6 : 0) + 7) % 7));
  const weekEnd = addDays(weekStart, 6);

  return rows.map((row) => {
    const dates = byHabit.get(row.id) ?? new Set<string>();
    const dateList = Array.from(dates).sort();
    let weekCount = 0;
    for (const date of dates) if (date >= weekStart && date <= weekEnd) weekCount += 1;
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      emoji: row.emoji,
      targetPerWeek: row.target_per_week,
      archived: row.archived === 1,
      position: row.position,
      createdAt: row.created_at,
      completedDates: dateList,
      weekCount,
      streak: streakFor(dates),
      consistency7: consistency(dates, row.created_at.slice(0, 10), 7),
      consistency30: consistency(dates, row.created_at.slice(0, 10), 30),
      consistency90: consistency(dates, row.created_at.slice(0, 10), 90),
    };
  });
}

export function getHabit(db: DatabaseSync, id: unknown): Habit {
  const habitId = requireId(id, 'ID habit');
  const habit = listHabits(db, true).find((item) => item.id === habitId);
  if (!habit) fail('Habit tidak ditemukan.');
  return habit;
}

export function createHabit(db: DatabaseSync, input: unknown): Habit {
  if (!input || typeof input !== 'object') fail('Data habit tidak valid.');
  const data = input as HabitInput;
  const name = requireString(data.name, 'Nama habit', { max: 120 });
  const maxRow = db.prepare('SELECT COALESCE(MAX(position), -1) AS p FROM habits').get() as { p: number };
  const result = db
    .prepare(
      'INSERT INTO habits (name, description, emoji, target_per_week, position, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(
      name,
      optionalString(data.description, 'Deskripsi', 2000),
      optionalString(data.emoji, 'Emoji', 8) || '✅',
      asInt(data.targetPerWeek, 'Target per minggu', { min: 1, max: 7, fallback: 7 }),
      Number(maxRow.p) + 1,
      nowIso(),
    );
  return getHabit(db, Number(result.lastInsertRowid));
}

export function updateHabit(db: DatabaseSync, id: unknown, patch: unknown): Habit {
  const habitId = requireId(id, 'ID habit');
  const current = getHabit(db, habitId);
  if (!patch || typeof patch !== 'object') fail('Data habit tidak valid.');
  const data = patch as Partial<HabitInput> & { archived?: boolean };
  db.prepare('UPDATE habits SET name = ?, description = ?, emoji = ?, target_per_week = ?, archived = ? WHERE id = ?').run(
    data.name !== undefined ? requireString(data.name, 'Nama habit', { max: 120 }) : current.name,
    data.description !== undefined
      ? optionalString(data.description, 'Deskripsi', 2000)
      : current.description,
    data.emoji !== undefined ? optionalString(data.emoji, 'Emoji', 8) || '✅' : current.emoji,
    data.targetPerWeek !== undefined
      ? asInt(data.targetPerWeek, 'Target per minggu', { min: 1, max: 7, fallback: 7 })
      : current.targetPerWeek,
    data.archived !== undefined ? (data.archived ? 1 : 0) : current.archived ? 1 : 0,
    habitId,
  );
  return getHabit(db, habitId);
}

export function deleteHabit(db: DatabaseSync, id: unknown): { ok: true } {
  const habitId = requireId(id, 'ID habit');
  const result = db.prepare('DELETE FROM habits WHERE id = ?').run(habitId);
  if (Number(result.changes) === 0) fail('Habit tidak ditemukan.');
  return { ok: true };
}

export function toggleHabit(db: DatabaseSync, id: unknown, date: unknown = todayStr()): Habit {
  const habitId = requireId(id, 'ID habit');
  const day = typeof date === 'string' && dateValid(date) ? date : todayStr();
  if (day > todayStr()) fail('Tidak bisa mencatat habit untuk tanggal di masa depan.');
  const habit = db.prepare('SELECT id FROM habits WHERE id = ?').get(habitId);
  if (!habit) fail('Habit tidak ditemukan.');

  const existing = db
    .prepare('SELECT id, completed FROM habit_logs WHERE habit_id = ? AND date = ?')
    .get(habitId, day) as { id: number; completed: number } | undefined;
  if (existing && existing.completed === 1) {
    db.prepare('DELETE FROM habit_logs WHERE id = ?').run(existing.id);
  } else if (existing) {
    db.prepare('UPDATE habit_logs SET completed = 1 WHERE id = ?').run(existing.id);
  } else {
    db.prepare('INSERT INTO habit_logs (habit_id, date, completed, created_at) VALUES (?, ?, 1, ?)').run(
      habitId,
      day,
      nowIso(),
    );
  }
  return getHabit(db, habitId);
}

export function setHabitLog(
  db: DatabaseSync,
  id: unknown,
  date: unknown,
  completed: unknown,
  note?: unknown,
): Habit {
  const habitId = requireId(id, 'ID habit');
  if (typeof date !== 'string' || !dateValid(date)) fail('Tanggal habit tidak valid.');
  if (date > todayStr()) fail('Tidak bisa mencatat habit untuk tanggal di masa depan.');
  const noteText = optionalString(note, 'Catatan', 1000);
  db.prepare(
    `INSERT INTO habit_logs (habit_id, date, completed, note, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(habit_id, date) DO UPDATE SET completed = excluded.completed, note = excluded.note`,
  ).run(habitId, date, completed ? 1 : 0, noteText, nowIso());
  return getHabit(db, habitId);
}

export function habitLogsInRange(
  db: DatabaseSync,
  from: string,
  to: string,
  habitId?: number,
): Array<{ habitId: number; date: string; completed: boolean; note: string }> {
  const rows = db
    .prepare(
      `SELECT habit_id, date, completed, note FROM habit_logs
       WHERE date BETWEEN ? AND ? ${habitId ? 'AND habit_id = ?' : ''} ORDER BY date`,
    )
    .all(...(habitId ? [from, to, habitId] : [from, to])) as Array<{
    habit_id: number;
    date: string;
    completed: number;
    note: string;
  }>;
  return rows.map((row) => ({
    habitId: row.habit_id,
    date: row.date,
    completed: row.completed === 1,
    note: row.note,
  }));
}

export function habitRateForDate(db: DatabaseSync, date: string): { total: number; done: number; rate: number } {
  const total = (
    db
      .prepare("SELECT COUNT(*) AS c FROM habits WHERE archived = 0 AND substr(created_at, 1, 10) <= ?")
      .get(date) as { c: number }
  ).c;
  const done = (
    db
      .prepare(
        'SELECT COUNT(*) AS c FROM habit_logs hl JOIN habits h ON h.id = hl.habit_id WHERE hl.date = ? AND hl.completed = 1 AND h.archived = 0',
      )
      .get(date) as { c: number }
  ).c;
  return {
    total: Number(total),
    done: Number(done),
    rate: Number(total) > 0 ? Math.round((Number(done) / Number(total)) * 100) : 0,
  };
}

/** Returns a date -> completion ratio map, used by analytics. */
export function habitRateSeries(db: DatabaseSync, from: string, to: string): Map<string, number> {
  const habits = db
    .prepare('SELECT id, created_at, archived FROM habits')
    .all() as Array<{ id: number; created_at: string; archived: number }>;
  if (habits.length === 0) return new Map();

  const logs = db
    .prepare('SELECT habit_id, date FROM habit_logs WHERE completed = 1 AND date BETWEEN ? AND ?')
    .all(from, to) as Array<{ habit_id: number; date: string }>;
  const perDay = new Map<string, Set<number>>();
  for (const log of logs) {
    if (!perDay.has(log.date)) perDay.set(log.date, new Set());
    perDay.get(log.date)!.add(log.habit_id);
  }

  const result = new Map<string, number>();
  let cursor = from;
  while (cursor <= to) {
    const active = habits.filter(
      (habit) => habit.archived === 0 && habit.created_at.slice(0, 10) <= cursor,
    ).length;
    const done = Array.from(perDay.get(cursor) ?? []).filter((id) =>
      habits.some((habit) => habit.id === id && habit.archived === 0),
    ).length;
    result.set(cursor, active > 0 ? Math.round((done / active) * 100) : 0);
    cursor = addDays(cursor, 1);
  }
  return result;
}
