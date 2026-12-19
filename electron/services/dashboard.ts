import type { DatabaseSync } from 'node:sqlite';
import type {
  ActiveFocus,
  ActiveTimer,
  Classification,
  DashboardData,
  Insight,
  Task,
  TimelineItem,
} from '../../shared/types';
import {
  addDays,
  clampNumber,
  dateOnly,
  diffDays,
  nowIso,
  parseLocal,
  todayStr,
} from '../../shared/dates';
import { getActiveFocus } from './focus';
import { getActiveTimer, listActivities } from './activities';
import { listTasks } from './tasks';
import { listEvents } from './events';
import { habitRateForDate, listHabits } from './habits';
import { getDailyTarget, getReview } from './reviews';
import { getSettings, plainList } from '../lib/util';
import { productivityMinutesForDay, realityCheck } from './analytics';

function greetingFor(hour: number): string {
  if (hour < 4) return 'Selamat malam';
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

const CLASSIFICATION_LABEL: Record<Classification, string> = {
  productive: 'Produktif',
  study: 'Belajar',
  break: 'Istirahat',
  leisure: 'Leisure',
  personal: 'Pribadi',
};

const PRIORITY_COLOR: Record<string, string> = {
  critical: '#f87171',
  high: '#fbbf24',
  medium: '#818cf8',
  low: '#64748b',
};

function eventLabel(type: string): string {
  if (type === 'class') return 'Kuliah';
  if (type === 'study') return 'Belajar';
  if (type === 'task') return 'Pengerjaan tugas';
  if (type === 'break') return 'Istirahat';
  if (type === 'personal') return 'Pribadi';
  return 'Jadwal';
}

export function getDashboard(db: DatabaseSync): DashboardData {
  const date = todayStr();
  const now = nowIso();
  const settings = getSettings(db);
  const hour = new Date().getHours();

  const counts = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN status != 'completed' THEN 1 ELSE 0 END), 0) AS remaining,
        COALESCE(SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END), 0) AS in_progress,
        COALESCE(SUM(CASE WHEN status != 'completed' AND deadline IS NOT NULL
          AND substr(deadline, 1, 10) < ? THEN 1 ELSE 0 END), 0) AS overdue,
        COALESCE(SUM(CASE WHEN substr(deadline, 1, 10) = ? THEN 1 ELSE 0 END), 0) AS today,
        COALESCE(SUM(CASE WHEN substr(completed_at, 1, 10) = ? THEN 1 ELSE 0 END), 0) AS completed_today,
        COALESCE(SUM(CASE WHEN substr(deadline, 1, 10) = ? AND estimated_minutes > 0 THEN estimated_minutes ELSE 0 END), 0) AS planned_today,
        COALESCE(SUM(CASE WHEN substr(deadline, 1, 10) = ? AND status != 'completed' AND estimated_minutes > 0 THEN estimated_minutes ELSE 0 END), 0) AS planned_remaining
       FROM tasks WHERE archived = 0`,
    )
    .get(date, date, date, date, date) as Record<string, number>;

  const activities = listActivities(db, { date, limit: 500 });
  const minutes = (classification: Classification) =>
    Math.round(
      activities
        .filter((activity) => activity.classification === classification)
        .reduce((sum, activity) => sum + activity.durationSeconds, 0) / 60,
    );

  const studyMinutes = minutes('study');
  const productiveOnly = minutes('productive');
  const productiveMinutes = productiveOnly + studyMinutes;
  const breakMinutes = minutes('break');
  const leisureMinutes = minutes('leisure');
  const personalMinutes = minutes('personal');
  const totalTrackedMinutes = productiveOnly + studyMinutes + breakMinutes + leisureMinutes + personalMinutes;

  const habitRate = habitRateForDate(db, date);
  const target = getDailyTarget(db, date);
  const targets = {
    studyMinutes: target?.studyMinutes ?? settings.dailyStudyTargetMinutes,
    tasks: target?.tasksTarget ?? settings.dailyTasksTarget,
    habitPct: target?.habitTargetPct ?? settings.habitTargetPct,
  };

  const dueToday = listTasks(db, { view: 'today', limit: 500 });
  const dueTotal = dueToday.length;
  const dueDone = dueToday.filter((task) => task.status === 'completed').length;

  const parts: Array<{ weight: number; value: number }> = [];
  if (dueTotal > 0) parts.push({ weight: 0.45, value: dueDone / dueTotal });
  parts.push({
    weight: 0.3,
    value: Math.min(1, targets.studyMinutes > 0 ? studyMinutes / targets.studyMinutes : 0),
  });
  if (habitRate.total > 0) {
    parts.push({
      weight: 0.25,
      value: Math.min(1, habitRate.rate / Math.max(1, targets.habitPct)),
    });
  }
  const weightSum = parts.reduce((sum, part) => sum + part.weight, 0);
  const progress = Math.round(
    (parts.reduce((sum, part) => sum + part.weight * part.value, 0) / (weightSum || 1)) * 100,
  );

  const activeTimer = getActiveTimer(db);
  const activeFocus = getActiveFocus(db);
  const todayEvents = listEvents(db, date, date);

  const timeline: TimelineItem[] = [];
  for (const event of todayEvents) {
    const ongoing = now >= event.startAt && now <= event.endAt;
    timeline.push({
      id: `event-${event.source}-${event.id}-${event.startAt}`,
      title: event.title,
      kind: event.source === 'course' ? 'class' : 'event',
      startAt: event.startAt,
      endAt: event.endAt,
      color: event.color,
      status: ongoing ? 'ongoing' : 'planned',
      classification: event.source === 'course' ? 'study' : null,
      meta: [eventLabel(event.type), event.location].filter(Boolean).join(' · '),
    });
  }
  for (const activity of activities) {
    timeline.push({
      id: `activity-${activity.id}`,
      title: activity.name,
      kind: 'activity',
      startAt: activity.startAt,
      endAt: activity.endAt,
      color: activity.categoryColor ?? '#64748b',
      status: 'done',
      classification: activity.classification,
      meta: `${CLASSIFICATION_LABEL[activity.classification]} · ${Math.round(activity.durationSeconds / 60)} menit`,
    });
  }
  for (const task of dueToday) {
    if (task.status === 'completed') continue;
    const startAt = task.deadline?.includes('T') ? task.deadline : `${date}T23:59:00`;
    const overdue = startAt < now;
    timeline.push({
      id: `task-${task.id}`,
      title: task.title,
      kind: 'task',
      startAt,
      endAt: null,
      color: PRIORITY_COLOR[task.priority] ?? '#818cf8',
      status: overdue ? 'overdue' : 'planned',
      classification: null,
      meta: `Tenggat · ${task.priority}`,
    });
  }
  timeline.sort((a, b) => a.startAt.localeCompare(b.startAt));

  const topRow = db
    .prepare(
      `SELECT name, COALESCE(SUM(duration_seconds), 0) AS seconds FROM activities
       WHERE substr(start_at, 1, 10) = ? GROUP BY name ORDER BY seconds DESC LIMIT 1`,
    )
    .get(date) as { name: string; seconds: number } | undefined;
  const topActivity = topRow ? { name: topRow.name, minutes: Math.round(Number(topRow.seconds) / 60) } : null;

  const allTasks = listTasks(db, { limit: 200 });
  const nextTask: Task | null = allTasks.find((task) => task.status !== 'completed') ?? null;

  const yesterday = addDays(date, -1);
  const yesterdayProductive = productivityMinutesForDay(db, yesterday);
  const deltaMinutes = productiveMinutes - yesterdayProductive;

  const lastActivity = db
    .prepare('SELECT MAX(start_at) AS last FROM activities')
    .get() as { last: string | null };
  const lastCompleted = db
    .prepare("SELECT MAX(completed_at) AS last FROM tasks WHERE status = 'completed'")
    .get() as { last: string | null };
  const lastDates = [lastActivity.last, lastCompleted.last].filter(Boolean) as string[];
  const lastDate = lastDates.sort().at(-1) ?? null;
  const daysInactive = lastDate ? diffDays(dateOnly(lastDate), date) : 0;

  const habits = listHabits(db);
  const missedHabits = habits.filter((habit) => !habit.completedDates.includes(date));

  let suggestion: DashboardData['restart']['suggestion'] = null;
  if (counts.remaining > 0) {
    const smallTask = allTasks
      .filter((task) => task.status !== 'completed' && task.estimatedMinutes > 0)
      .sort((a, b) => a.estimatedMinutes - b.estimatedMinutes)[0];
    const task = smallTask ?? nextTask;
    if (task) {
      suggestion = {
        kind: 'task',
        label: task.title,
        detail: task.estimatedMinutes > 0 ? `Hanya ${task.estimatedMinutes} menit.` : 'Satu langkah kecil sudah cukup.',
      };
    }
  } else if (habits.length > 0) {
    const softest = [...habits].sort((a, b) => a.consistency30 - b.consistency30)[0]!;
    suggestion = { kind: 'habit', label: softest.name, detail: 'Catat satu habit hari ini.' };
  } else {
    suggestion = { kind: 'study', label: 'Belajar 25 menit', detail: 'Mulai timer fokus sebentar saja.' };
  }

  const restart = {
    active: daysInactive > settings.restartAfterDays && lastDate !== null,
    daysInactive,
    suggestion,
  };

  const eventMinutesToday = todayEvents.reduce((sum, event) => {
    const start = parseLocal(event.startAt).getTime();
    const end = parseLocal(event.endAt).getTime();
    return sum + Math.max(0, (end - start) / 60000);
  }, 0);
  const plannedMinutes = Number(counts.planned_today) + Math.round(eventMinutesToday);
  const overplanning =
    plannedMinutes > settings.dayCapacityMinutes
      ? {
          over: true,
          plannedMinutes: Math.round(plannedMinutes),
          capacityMinutes: settings.dayCapacityMinutes,
        }
      : { over: false, plannedMinutes: Math.round(plannedMinutes), capacityMinutes: settings.dayCapacityMinutes };

  const activeDays = (
    db
      .prepare(
        `SELECT COUNT(DISTINCT substr(start_at, 1, 10)) AS c FROM activities
         WHERE substr(start_at, 1, 10) >= ? AND substr(start_at, 1, 10) <= ?`,
      )
      .get(addDays(date, -6), date) as { c: number }
  ).c;

  const reviewDone = getReview(db, 'daily', date) !== null;
  const reality = realityCheck(db, 30);

  const insights: Insight[] = [];
  if (restart.active) {
    insights.push({
      id: 'restart',
      tone: 'neutral',
      title: 'Mode mulai ulang',
      detail: `${daysInactive} hari tanpa catatan bukan kegagalan. Mulai dari satu pekerjaan kecil hari ini.`,
    });
  }
  if (overplanning.over) {
    insights.push({
      id: 'overplan',
      tone: 'warning',
      title: 'Rencana hari ini terlalu padat',
      detail: `Perkiraan ${Math.round(plannedMinutes / 60)} jam terpakai, kapasitas realistis ${Math.round(settings.dayCapacityMinutes / 60)} jam. Kurangi satu atau dua item.`,
    });
  }
  if (yesterdayProductive > 0 || productiveMinutes > 0) {
    insights.push({
      id: 'comparison',
      tone: deltaMinutes >= 0 ? 'positive' : 'neutral',
      title:
        deltaMinutes >= 0
          ? `Produktivitas naik ${deltaMinutes} menit dari kemarin`
          : `Produktivitas turun ${Math.abs(deltaMinutes)} menit dari kemarin`,
      detail: `Hari ini ${productiveMinutes} menit produktif (termasuk ${studyMinutes} menit belajar).`,
    });
  }
  if (nextTask) {
    insights.push({
      id: 'next',
      tone: 'neutral',
      title: `Prioritas berikutnya: ${nextTask.title}`,
      detail: nextTask.deadline
        ? `Tenggat ${nextTask.deadline.slice(0, 10)}${nextTask.estimatedMinutes ? ` · estimasi ${nextTask.estimatedMinutes} menit` : ''}.`
        : nextTask.estimatedMinutes
          ? `Estimasi ${nextTask.estimatedMinutes} menit.`
          : 'Belum punya tenggat. Kerjakan saat energi masih ada.',
      action: 'Buka tugas',
    });
  }
  if (counts.overdue > 0) {
    insights.push({
      id: 'overdue',
      tone: 'warning',
      title: `${counts.overdue} tugas lewat tenggat`,
      detail: 'Tugas lewat tenggat bukan kegagalan. Pilih lanjutkan, jadwalkan ulang, atau batalkan.',
    });
  }
  if (missedHabits.length > 0) {
    insights.push({
      id: 'habits',
      tone: 'neutral',
      title: `${missedHabits.length} habit belum dicatat hari ini`,
      detail: missedHabits
        .slice(0, 3)
        .map((habit) => habit.name)
        .join(', '),
    });
  } else if (habitRate.total > 0) {
    insights.push({
      id: 'habits',
      tone: 'positive',
      title: 'Semua habit hari ini sudah dicatat',
      detail: 'Konsistensi kecil yang diulang lebih penting daripada sempurna sekali.',
    });
  }
  if (topActivity && topActivity.minutes > 0) {
    insights.push({
      id: 'top',
      tone: 'neutral',
      title: `Waktu terbanyak: ${topActivity.name}`,
      detail: `${topActivity.minutes} menit tercatat hari ini.`,
    });
  }
  if (reality.samples >= 3 && reality.ratio > 0) {
    insights.push({
      id: 'reality',
      tone: 'neutral',
      title:
        reality.ratio > 1.25
          ? 'Estimasi cenderung terlalu optimis'
          : reality.ratio < 0.75
            ? 'Estimasi cenderung terlalu longgar'
            : 'Estimasi waktu cukup realistis',
      detail: `Rata-rata estimasi ${reality.avgEstimate} menit vs aktual ${reality.avgActual} menit (${reality.samples} tugas selesai).`,
    });
  }
  insights.push({
    id: 'consistency',
    tone: activeDays >= 4 ? 'positive' : 'neutral',
    title: `Aktif ${activeDays} dari 7 hari terakhir`,
    detail: 'Konsistensi dihitung dari aktivitas yang benar-benar dicatat, bukan rencana.',
  });

  return {
    date,
    now,
    greeting: greetingFor(hour),
    tasks: {
      total: Number(counts.total),
      completed: Number(counts.completed_today),
      remaining: Number(counts.remaining),
      overdue: Number(counts.overdue),
      inProgress: Number(counts.in_progress),
      today: Number(counts.today),
    },
    plannedMinutes: Math.round(plannedMinutes),
    productiveMinutes,
    studyMinutes,
    breakMinutes,
    leisureMinutes,
    personalMinutes,
    totalTrackedMinutes,
    habit: habitRate,
    targets,
    progress: clampNumber(progress, 0, 100, 0),
    activeTimer,
    activeFocus,
    timeline,
    insights: insights.slice(0, 6),
    topActivity,
    nextTask,
    reviewDone,
    restart,
    overplanning,
    comparison: { yesterdayProductiveMinutes: yesterdayProductive, deltaMinutes },
    consistency: { activeDays: Number(activeDays), window: 7 },
  };
}

export function dashboardFacets(db: DatabaseSync): {
  habits: number;
  tasks: number;
  activeTimer: ActiveTimer | null;
  activeFocus: ActiveFocus | null;
} {
  return {
    habits: listHabits(db).length,
    tasks: plainList<{ id: number }>(db.prepare('SELECT id FROM tasks WHERE archived = 0').all()).length,
    activeTimer: getActiveTimer(db),
    activeFocus: getActiveFocus(db),
  };
}
