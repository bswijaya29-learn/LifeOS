import type { DatabaseSync } from 'node:sqlite';
import type { EventType, LifeEvent, Recurrence, ScheduleSlot } from '../../shared/types';
import {
  addDays,
  addMonths,
  dateValid,
  diffDays,
  isoDateTimeValid,
  isoWeekday,
  nowIso,
  todayStr,
} from '../../shared/dates';
import {
  asEnum,
  fail,
  optionalId,
  optionalString,
  plainList,
  requireId,
  requireString,
} from '../lib/util';

const EVENT_TYPES = ['class', 'study', 'task', 'break', 'personal', 'other'] as const;
const RECURRENCES_EVENT = ['none', 'daily', 'weekly', 'monthly'] as const;

export const EVENT_COLORS: Record<EventType, string> = {
  class: '#818cf8',
  study: '#22d3ee',
  task: '#a78bfa',
  break: '#f472b6',
  personal: '#34d399',
  other: '#94a3b8',
};

function normalizeDateTime(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(`${field} wajib diisi.`);
  let trimmed = value.trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)) trimmed += ':00';
  if (!isoDateTimeValid(trimmed)) fail(`${field} tidak valid.`);
  return trimmed;
}

function parseSchedule(raw: unknown): ScheduleSlot[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .map((slot) => ({
            day: Number(slot?.day),
            start: String(slot?.start ?? ''),
            end: String(slot?.end ?? ''),
            room: String(slot?.room ?? ''),
          }))
          .filter((slot) => slot.day >= 1 && slot.day <= 7 && slot.start && slot.end)
      : [];
  } catch {
    return [];
  }
}

interface EventRow {
  id: number;
  title: string;
  description: string;
  type: EventType;
  start_at: string;
  end_at: string;
  all_day: number;
  recurrence: Recurrence;
  recurrence_end: string | null;
  course_id: number | null;
  task_id: number | null;
  color: string;
  location: string;
  created_at: string;
}

function mapEvent(row: EventRow): LifeEvent {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    type: row.type,
    startAt: row.start_at,
    endAt: row.end_at,
    allDay: row.all_day === 1,
    recurrence: row.recurrence,
    recurrenceEnd: row.recurrence_end,
    courseId: row.course_id,
    taskId: row.task_id,
    color: row.color,
    location: row.location,
    createdAt: row.created_at,
    source: 'event',
  };
}

export function expandEvent(event: LifeEvent, from: string, to: string): LifeEvent[] {
  const startDate = event.startAt.slice(0, 10);
  const endDate = event.endAt.slice(0, 10);
  const startTime = event.startAt.slice(11, 19) || '00:00:00';
  const endTime = event.endAt.slice(11, 19) || '23:59:59';
  const span = Math.max(0, diffDays(startDate, endDate));
  const limitDate = event.recurrenceEnd ?? to;

  if (event.recurrence === 'none') {
    const overlaps = startDate <= to && endDate >= from;
    return overlaps ? [event] : [];
  }

  const results: LifeEvent[] = [];
  for (let index = 0; index < 1000; index += 1) {
    const date =
      event.recurrence === 'daily'
        ? addDays(startDate, index)
        : event.recurrence === 'weekly'
          ? addDays(startDate, index * 7)
          : addMonths(startDate, index);
    if (date > to) break;
    if (date > limitDate) break;
    if (date < from) continue;
    const occurrenceStart = `${date}T${startTime}`;
    const occurrenceEndDate = addDays(date, span);
    results.push({
      ...event,
      startAt: occurrenceStart,
      endAt: `${occurrenceEndDate}T${endTime}`,
      virtual: false,
      source: 'event',
    });
  }
  return results;
}

export function listEvents(
  db: DatabaseSync,
  from: string,
  to: string,
  includeCourses = true,
): LifeEvent[] {
  if (!dateValid(from) || !dateValid(to)) fail('Rentang tanggal tidak valid.');
  if (from > to) fail('Tanggal mulai harus sebelum tanggal selesai.');

  const rows = plainList<EventRow>(
    db
      .prepare(
        `SELECT * FROM events
         WHERE substr(start_at, 1, 10) <= ?
           AND (recurrence != 'none' OR substr(end_at, 1, 10) >= ?)
         ORDER BY start_at`,
      )
      .all(to, from),
  );

  const results: LifeEvent[] = [];
  for (const row of rows) results.push(...expandEvent(mapEvent(row), from, to));

  if (includeCourses) {
    const courses = db
      .prepare('SELECT id, name, code, color, schedule_json, notes FROM courses')
      .all() as Array<{
      id: number;
      name: string;
      code: string;
      color: string;
      schedule_json: string;
      notes: string;
    }>;
    let cursor = from;
    while (cursor <= to) {
      const weekday = isoWeekday(cursor);
      for (const course of courses) {
        const slots = parseSchedule(course.schedule_json);
        for (const slot of slots) {
          if (slot.day !== weekday) continue;
          results.push({
            id: course.id,
            title: course.name,
            description: course.notes,
            type: 'class',
            startAt: `${cursor}T${slot.start}:00`,
            endAt: `${cursor}T${slot.end}:00`,
            allDay: false,
            recurrence: 'weekly',
            recurrenceEnd: null,
            courseId: course.id,
            taskId: null,
            color: course.color,
            location: slot.room ?? '',
            createdAt: '',
            virtual: true,
            source: 'course',
          });
        }
      }
      cursor = addDays(cursor, 1);
    }
  }

  return results.sort((a, b) => a.startAt.localeCompare(b.startAt));
}

export function createEvent(db: DatabaseSync, input: unknown): LifeEvent {
  if (!input || typeof input !== 'object') fail('Data jadwal tidak valid.');
  const data = input as Partial<LifeEvent>;
  const type = asEnum(data.type, EVENT_TYPES, 'Jenis jadwal', 'personal');
  const startAt = normalizeDateTime(data.startAt, 'Waktu mulai');
  const endAt = normalizeDateTime(data.endAt, 'Waktu selesai');
  if (endAt <= startAt) fail('Waktu selesai harus setelah waktu mulai.');
  const recurrenceEnd =
    data.recurrenceEnd && dateValid(data.recurrenceEnd) ? data.recurrenceEnd : null;

  const result = db
    .prepare(
      `INSERT INTO events (title, description, type, start_at, end_at, all_day, recurrence, recurrence_end,
        course_id, task_id, color, location, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      requireString(data.title, 'Judul jadwal', { max: 200 }),
      optionalString(data.description, 'Deskripsi', 5000),
      type,
      startAt,
      endAt,
      data.allDay ? 1 : 0,
      asEnum(data.recurrence, RECURRENCES_EVENT, 'Pengulangan', 'none'),
      recurrenceEnd,
      optionalId(data.courseId, 'Mata kuliah'),
      optionalId(data.taskId, 'Tugas'),
      optionalString(data.color, 'Warna', 20) || EVENT_COLORS[type],
      optionalString(data.location, 'Lokasi', 200),
      nowIso(),
    );
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(
    Number(result.lastInsertRowid),
  ) as unknown as EventRow;
  return mapEvent(row);
}

export function updateEvent(db: DatabaseSync, id: unknown, patch: unknown): LifeEvent {
  const eventId = requireId(id, 'ID jadwal');
  const currentRow = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as EventRow | undefined;
  if (!currentRow) fail('Jadwal tidak ditemukan.');
  if (!patch || typeof patch !== 'object') fail('Data jadwal tidak valid.');
  const data = patch as Partial<LifeEvent>;
  const current = mapEvent(currentRow);

  const type =
    data.type !== undefined ? asEnum(data.type, EVENT_TYPES, 'Jenis jadwal', 'personal') : current.type;
  const startAt =
    data.startAt !== undefined ? normalizeDateTime(data.startAt, 'Waktu mulai') : current.startAt;
  const endAt =
    data.endAt !== undefined ? normalizeDateTime(data.endAt, 'Waktu selesai') : current.endAt;
  if (endAt <= startAt) fail('Waktu selesai harus setelah waktu mulai.');

  db.prepare(
    `UPDATE events SET title = ?, description = ?, type = ?, start_at = ?, end_at = ?, all_day = ?,
      recurrence = ?, recurrence_end = ?, course_id = ?, task_id = ?, color = ?, location = ? WHERE id = ?`,
  ).run(
    data.title !== undefined ? requireString(data.title, 'Judul jadwal', { max: 200 }) : current.title,
    data.description !== undefined
      ? optionalString(data.description, 'Deskripsi', 5000)
      : current.description,
    type,
    startAt,
    endAt,
    data.allDay !== undefined ? (data.allDay ? 1 : 0) : current.allDay ? 1 : 0,
    data.recurrence !== undefined
      ? asEnum(data.recurrence, RECURRENCES_EVENT, 'Pengulangan', 'none')
      : current.recurrence,
    data.recurrenceEnd !== undefined
      ? data.recurrenceEnd && dateValid(data.recurrenceEnd)
        ? data.recurrenceEnd
        : null
      : current.recurrenceEnd,
    data.courseId !== undefined ? optionalId(data.courseId, 'Mata kuliah') : current.courseId,
    data.taskId !== undefined ? optionalId(data.taskId, 'Tugas') : current.taskId,
    data.color !== undefined
      ? optionalString(data.color, 'Warna', 20) || EVENT_COLORS[type]
      : current.color,
    data.location !== undefined ? optionalString(data.location, 'Lokasi', 200) : current.location,
    eventId,
  );
  const row = db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as unknown as EventRow;
  return mapEvent(row);
}

export function deleteEvent(db: DatabaseSync, id: unknown): { ok: true } {
  const eventId = requireId(id, 'ID jadwal');
  const result = db.prepare('DELETE FROM events WHERE id = ?').run(eventId);
  if (Number(result.changes) === 0) fail('Jadwal tidak ditemukan.');
  return { ok: true };
}

export function todayEvents(db: DatabaseSync, date = todayStr()): LifeEvent[] {
  return listEvents(db, date, date);
}
