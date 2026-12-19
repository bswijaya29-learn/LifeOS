import type { DatabaseSync } from 'node:sqlite';
import type {
  Classification,
  DaySeries,
  MonthlyAnalytics,
  RangeAnalytics,
  TaskStatus,
} from '../../shared/types';
import {
  addDays,
  dateOnly,
  dateValid,
  monthEnd,
  monthStart,
  todayStr,
} from '../../shared/dates';
import { habitRateSeries } from './habits';
import { listProjects } from './projects';
import { plainList } from '../lib/util';

interface ActivityAggregate {
  day: string;
  classification: Classification;
  seconds: number;
}

const PRODUCTIVE = new Set<Classification>(['productive', 'study']);

function dateList(from: string, to: string): string[] {
  const dates: string[] = [];
  let cursor = from;
  while (cursor <= to) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return dates;
}

function aggregateActivities(db: DatabaseSync, from: string, to: string): ActivityAggregate[] {
  const rows = db
    .prepare(
      `SELECT substr(start_at, 1, 10) AS day, classification, COALESCE(SUM(duration_seconds), 0) AS seconds
       FROM activities WHERE substr(start_at, 1, 10) BETWEEN ? AND ?
       GROUP BY day, classification`,
    )
    .all(from, to) as Array<{ day: string; classification: Classification; seconds: number }>;
  return rows.map((row) => ({ ...row, seconds: Number(row.seconds) }));
}

function mapByDay<T extends { day: string }>(rows: T[]): Map<string, T> {
  return new Map(rows.map((row) => [row.day, row]));
}

export function buildDaySeries(db: DatabaseSync, from: string, to: string): DaySeries[] {
  const dates = dateList(from, to);
  const activities = aggregateActivities(db, from, to);
  const activityByDay = new Map<string, Record<Classification, number>>();
  for (const row of activities) {
    if (!activityByDay.has(row.day)) {
      activityByDay.set(row.day, {
        productive: 0,
        study: 0,
        break: 0,
        leisure: 0,
        personal: 0,
      });
    }
    activityByDay.get(row.day)![row.classification] += row.seconds;
  }

  const completed = mapByDay(
    plainList<{ day: string; c: number }>(
      db
        .prepare(
          `SELECT substr(completed_at, 1, 10) AS day, COUNT(*) AS c FROM tasks
           WHERE status = 'completed' AND completed_at IS NOT NULL
             AND substr(completed_at, 1, 10) BETWEEN ? AND ? GROUP BY day`,
        )
        .all(from, to),
    ),
  );

  const planned = mapByDay(
    plainList<{ day: string; m: number }>(
      db
        .prepare(
          `SELECT substr(deadline, 1, 10) AS day, COALESCE(SUM(estimated_minutes), 0) AS m FROM tasks
           WHERE archived = 0 AND deadline IS NOT NULL AND substr(deadline, 1, 10) BETWEEN ? AND ?
           GROUP BY day`,
        )
        .all(from, to),
    ),
  );

  const focus = mapByDay(
    plainList<{ day: string; s: number }>(
      db
        .prepare(
          `SELECT substr(started_at, 1, 10) AS day, COALESCE(SUM(actual_seconds), 0) AS s FROM focus_sessions
           WHERE mode IN ('pomodoro','custom','free') AND substr(started_at, 1, 10) BETWEEN ? AND ?
           GROUP BY day`,
        )
        .all(from, to),
    ),
  );

  const habitRates = habitRateSeries(db, from, to);

  return dates.map((date) => {
    const buckets = activityByDay.get(date) ?? {
      productive: 0,
      study: 0,
      break: 0,
      leisure: 0,
      personal: 0,
    };
    return {
      date,
      productiveMinutes: Math.round((buckets.productive + buckets.study) / 60),
      studyMinutes: Math.round(buckets.study / 60),
      breakMinutes: Math.round(buckets.break / 60),
      leisureMinutes: Math.round(buckets.leisure / 60),
      personalMinutes: Math.round(buckets.personal / 60),
      completedTasks: Number(completed.get(date)?.c ?? 0),
      habitRate: habitRates.get(date) ?? 0,
      plannedMinutes: Number(planned.get(date)?.m ?? 0),
      focusMinutes: Math.round(Number(focus.get(date)?.s ?? 0) / 60),
    };
  });
}

function rangeTotals(db: DatabaseSync, from: string, to: string) {
  const rows = db
    .prepare(
      `SELECT classification, COALESCE(SUM(duration_seconds), 0) AS seconds FROM activities
       WHERE substr(start_at, 1, 10) BETWEEN ? AND ? GROUP BY classification`,
    )
    .all(from, to) as Array<{ classification: Classification; seconds: number }>;
  const byClass = new Map(rows.map((row) => [row.classification, Number(row.seconds)]));
  const productive = (byClass.get('productive') ?? 0) + (byClass.get('study') ?? 0);
  const completedTasks = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM tasks WHERE status = 'completed' AND completed_at IS NOT NULL
         AND substr(completed_at, 1, 10) BETWEEN ? AND ?`,
      )
      .get(from, to) as { c: number }
  ).c;
  return {
    productiveMinutes: Math.round(productive / 60),
    studyMinutes: Math.round((byClass.get('study') ?? 0) / 60),
    completedTasks: Number(completedTasks),
  };
}

function habitConsistency(db: DatabaseSync, from: string, to: string): { rate: number; completed: number; possible: number } {
  const habits = db
    .prepare("SELECT id, created_at FROM habits WHERE archived = 0")
    .all() as Array<{ id: number; created_at: string }>;
  if (habits.length === 0) return { rate: 0, completed: 0, possible: 0 };
  const logs = db
    .prepare('SELECT habit_id, date FROM habit_logs WHERE completed = 1 AND date BETWEEN ? AND ?')
    .all(from, to) as Array<{ habit_id: number; date: string }>;
  const activeIds = new Set(habits.map((habit) => habit.id));
  const doneByDay = new Map<string, number>();
  for (const log of logs) {
    if (!activeIds.has(log.habit_id)) continue;
    doneByDay.set(log.date, (doneByDay.get(log.date) ?? 0) + 1);
  }
  let possible = 0;
  let completed = 0;
  for (const date of dateList(from, to)) {
    const active = habits.filter((habit) => dateOnly(habit.created_at) <= date).length;
    possible += active;
    completed += Math.min(active, doneByDay.get(date) ?? 0);
  }
  return {
    rate: possible > 0 ? Math.round((completed / possible) * 100) : 0,
    completed,
    possible,
  };
}

export function getRangeAnalytics(db: DatabaseSync, fromInput: unknown, toInput?: unknown): RangeAnalytics {
  const today = todayStr();
  const from = typeof fromInput === 'string' && dateValid(fromInput) ? fromInput : addDays(today, -6);
  const to = typeof toInput === 'string' && dateValid(toInput) ? toInput : today;
  if (from > to) throw new Error('Rentang analitik tidak valid.');
  const days = buildDaySeries(db, from, to);

  const topActivities = (
    db
      .prepare(
        `SELECT name, COALESCE(SUM(duration_seconds), 0) AS seconds, COUNT(*) AS sessions FROM activities
         WHERE substr(start_at, 1, 10) BETWEEN ? AND ?
         GROUP BY name ORDER BY seconds DESC LIMIT 8`,
      )
      .all(from, to) as Array<{ name: string; seconds: number; sessions: number }>
  ).map((row) => ({
    name: row.name,
    minutes: Math.round(Number(row.seconds) / 60),
    sessions: Number(row.sessions),
  }));

  const distributionRows = db
    .prepare(
      `SELECT classification, COALESCE(SUM(duration_seconds), 0) AS seconds FROM activities
       WHERE substr(start_at, 1, 10) BETWEEN ? AND ? GROUP BY classification`,
    )
    .all(from, to) as Array<{ classification: Classification; seconds: number }>;

  const focusSeconds = (
    db
      .prepare(
        `SELECT COALESCE(SUM(actual_seconds), 0) AS s FROM focus_sessions
         WHERE substr(started_at, 1, 10) BETWEEN ? AND ?`,
      )
      .get(from, to) as { s: number }
  ).s;

  const createdTasks = (
    db
      .prepare(
        `SELECT COUNT(*) AS c FROM tasks WHERE substr(created_at, 1, 10) BETWEEN ? AND ?`,
      )
      .get(from, to) as { c: number }
  ).c;

  const plannedVsActualRow = db
    .prepare(
      `SELECT COALESCE(SUM(estimated_minutes), 0) AS planned, COALESCE(SUM(actual_minutes), 0) AS actual
       FROM tasks WHERE archived = 0 AND deadline IS NOT NULL AND substr(deadline, 1, 10) BETWEEN ? AND ?`,
    )
    .get(from, to) as { planned: number; actual: number };

  const totalsActivities = rangeTotals(db, from, to);
  const trackedSeconds = distributionRows.reduce((sum, row) => sum + Number(row.seconds), 0);
  const totalCompleted = days.reduce((sum, day) => sum + day.completedTasks, 0);
  const bestDay = days.reduce<{ date: string; productiveMinutes: number } | null>(
    (best, day) =>
      !best || day.productiveMinutes > best.productiveMinutes
        ? { date: day.date, productiveMinutes: day.productiveMinutes }
        : best,
    null,
  );

  const span = days.length || 1;
  const previousTo = addDays(from, -1);
  const previousFrom = addDays(previousTo, -(span - 1));
  const previous = rangeTotals(db, previousFrom, previousTo);

  return {
    from,
    to,
    days,
    totals: {
      productiveMinutes: totalsActivities.productiveMinutes,
      studyMinutes: totalsActivities.studyMinutes,
      breakMinutes: Math.round(
        days.reduce((sum, day) => sum + day.breakMinutes, 0),
      ),
      leisureMinutes: Math.round(days.reduce((sum, day) => sum + day.leisureMinutes, 0)),
      personalMinutes: Math.round(days.reduce((sum, day) => sum + day.personalMinutes, 0)),
      trackedMinutes: Math.round(Number(trackedSeconds) / 60),
      focusMinutes: Math.round(Number(focusSeconds) / 60),
      completedTasks: totalCompleted,
      createdTasks: Number(createdTasks),
      avgProductiveMinutes: Math.round(totalsActivities.productiveMinutes / span),
      avgTasksPerDay: Math.round((totalCompleted / span) * 10) / 10,
    },
    topActivities,
    bestDay: bestDay && bestDay.productiveMinutes > 0 ? bestDay : null,
    habitConsistency: habitConsistency(db, from, to),
    plannedVsActual: {
      plannedMinutes: Number(plannedVsActualRow.planned),
      actualMinutes: Number(plannedVsActualRow.actual),
      ratio:
        Number(plannedVsActualRow.planned) > 0
          ? Math.round((Number(plannedVsActualRow.actual) / Number(plannedVsActualRow.planned)) * 100) / 100
          : 0,
    },
    timeDistribution: distributionRows.map((row) => ({
      classification: row.classification,
      minutes: Math.round(Number(row.seconds) / 60),
    })),
    previous,
  };
}

export function getMonthlyAnalytics(db: DatabaseSync, monthInput: unknown): MonthlyAnalytics {
  const month =
    typeof monthInput === 'string' && /^\d{4}-\d{2}$/.test(monthInput)
      ? monthInput
      : todayStr().slice(0, 7);
  const from = monthStart(`${month}-01`);
  const to = monthEnd(from);
  const range = getRangeAnalytics(db, from, to);

  const learning = db
    .prepare(
      `SELECT COUNT(*) AS count, COALESCE(SUM(study_minutes), 0) AS minutes,
              COALESCE(AVG(understanding), 0) AS understanding
       FROM course_materials WHERE studied_on BETWEEN ? AND ?`,
    )
    .get(from, to) as { count: number; minutes: number; understanding: number };

  const projects = listProjects(db);
  const active = projects.filter((project) => project.status === 'active').length;
  const completed = projects.filter((project) => project.status === 'completed').length;
  const avgProgress =
    projects.length > 0
      ? Math.round(projects.reduce((sum, project) => sum + project.progress, 0) / projects.length)
      : 0;

  const taskStatusRows = db
    .prepare(
      `SELECT status, COUNT(*) AS c FROM tasks WHERE archived = 0 GROUP BY status`,
    )
    .all() as Array<{ status: TaskStatus; c: number }>;

  return {
    month,
    range,
    learning: {
      studyHours:
        Math.round(
          ((range.totals.studyMinutes + Number(learning.minutes)) / 60) * 10,
        ) / 10,
      materialsStudied: Number(learning.count),
      avgUnderstanding: Math.round(Number(learning.understanding) * 10) / 10,
    },
    projects: { active, completed, avgProgress },
    taskStatus: taskStatusRows.map((row) => ({ status: row.status, count: Number(row.c) })),
  };
}

export function realityCheck(db: DatabaseSync, days = 30): {
  samples: number;
  avgEstimate: number;
  avgActual: number;
  ratio: number;
} {
  const from = addDays(todayStr(), -(days - 1));
  const row = db
    .prepare(
      `SELECT COUNT(*) AS c, COALESCE(AVG(estimated_minutes), 0) AS est,
              COALESCE(AVG(actual_minutes), 0) AS act
       FROM tasks WHERE status = 'completed' AND completed_at IS NOT NULL
         AND substr(completed_at, 1, 10) >= ? AND estimated_minutes > 0 AND actual_minutes > 0`,
    )
    .get(from) as { c: number; est: number; act: number };
  const avgEstimate = Math.round(Number(row.est));
  const avgActual = Math.round(Number(row.act));
  return {
    samples: Number(row.c),
    avgEstimate,
    avgActual,
    ratio: avgEstimate > 0 ? Math.round((avgActual / avgEstimate) * 100) / 100 : 0,
  };
}

export function productivityMinutesForDay(db: DatabaseSync, date: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(duration_seconds), 0) AS s FROM activities
       WHERE substr(start_at, 1, 10) = ? AND classification IN ('productive','study')`,
    )
    .get(date) as { s: number };
  return Math.round(Number(row.s) / 60);
}
