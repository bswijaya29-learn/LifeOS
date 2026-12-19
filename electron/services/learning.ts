import type { DatabaseSync } from 'node:sqlite';
import type {
  Course,
  CourseMaterial,
  ScheduleSlot,
  Skill,
  SkillResource,
  SkillTask,
} from '../../shared/types';
import { dateValid, isTimeString, nowIso, todayStr } from '../../shared/dates';
import {
  asInt,
  fail,
  optionalString,
  plainList,
  requireId,
  requireString,
} from '../lib/util';

function parseSchedule(raw: unknown): ScheduleSlot[] {
  if (typeof raw !== 'string') return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((slot) => slot && typeof slot === 'object')
      .map((slot) => ({
        day: Number(slot.day),
        start: String(slot.start ?? ''),
        end: String(slot.end ?? ''),
        room: typeof slot.room === 'string' ? slot.room : '',
      }))
      .filter(
        (slot) =>
          Number.isInteger(slot.day) &&
          slot.day >= 1 &&
          slot.day <= 7 &&
          isTimeString(slot.start) &&
          isTimeString(slot.end),
      );
  } catch {
    return [];
  }
}

export function normalizeSchedule(value: unknown): ScheduleSlot[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) fail('Jadwal kuliah tidak valid.');
  const slots: ScheduleSlot[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const slot = item as Record<string, unknown>;
    if (slots.length >= 30) break;
    const day = Number(slot.day);
    if (!Number.isInteger(day) || day < 1 || day > 7) fail('Hari jadwal harus 1 (Senin) sampai 7 (Minggu).');
    if (!isTimeString(slot.start) || !isTimeString(slot.end)) fail('Jam jadwal tidak valid (format HH:mm).');
    if (slot.start >= slot.end) fail('Jam mulai jadwal harus sebelum jam selesai.');
    slots.push({
      day,
      start: slot.start,
      end: slot.end,
      room: optionalString(slot.room, 'Ruangan', 60),
    });
  }
  return slots;
}

interface CourseRow {
  id: number;
  name: string;
  code: string;
  lecturer: string;
  semester: string;
  color: string;
  schedule_json: string;
  notes: string;
  created_at: string;
  activity_seconds: number;
  material_minutes: number;
  material_count: number;
  task_count: number;
  open_task_count: number;
}

function mapCourse(row: CourseRow): Course {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    lecturer: row.lecturer,
    semester: row.semester,
    color: row.color,
    schedule: parseSchedule(row.schedule_json),
    notes: row.notes,
    createdAt: row.created_at,
    studyMinutes: Math.round(Number(row.activity_seconds) / 60) + Number(row.material_minutes),
    materialCount: Number(row.material_count),
    taskCount: Number(row.task_count),
    openTaskCount: Number(row.open_task_count),
  };
}

const COURSE_SELECT = `
  SELECT co.*,
    (SELECT COALESCE(SUM(duration_seconds), 0) FROM activities a WHERE a.course_id = co.id) AS activity_seconds,
    (SELECT COALESCE(SUM(study_minutes), 0) FROM course_materials m WHERE m.course_id = co.id) AS material_minutes,
    (SELECT COUNT(*) FROM course_materials m WHERE m.course_id = co.id) AS material_count,
    (SELECT COUNT(*) FROM tasks t WHERE t.course_id = co.id AND t.archived = 0) AS task_count,
    (SELECT COUNT(*) FROM tasks t WHERE t.course_id = co.id AND t.archived = 0 AND t.status != 'completed') AS open_task_count
  FROM courses co
`;

export function listCourses(db: DatabaseSync): Course[] {
  return plainList<CourseRow>(db.prepare(`${COURSE_SELECT} ORDER BY co.name`).all()).map(mapCourse);
}

export function getCourse(db: DatabaseSync, id: unknown): Course {
  const courseId = requireId(id, 'ID mata kuliah');
  const row = db.prepare(`${COURSE_SELECT} WHERE co.id = ?`).get(courseId) as CourseRow | undefined;
  if (!row) fail('Mata kuliah tidak ditemukan.');
  return mapCourse(row);
}

export function createCourse(db: DatabaseSync, input: unknown): Course {
  if (!input || typeof input !== 'object') fail('Data mata kuliah tidak valid.');
  const data = input as Partial<Course>;
  const result = db
    .prepare(
      `INSERT INTO courses (name, code, lecturer, semester, color, schedule_json, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      requireString(data.name, 'Nama mata kuliah', { max: 150 }),
      optionalString(data.code, 'Kode', 40),
      optionalString(data.lecturer, 'Dosen', 120),
      optionalString(data.semester, 'Semester', 40),
      optionalString(data.color, 'Warna', 20) || '#6366f1',
      JSON.stringify(normalizeSchedule(data.schedule)),
      optionalString(data.notes, 'Catatan', 5000),
      nowIso(),
    );
  return getCourse(db, Number(result.lastInsertRowid));
}

export function updateCourse(db: DatabaseSync, id: unknown, patch: unknown): Course {
  const courseId = requireId(id, 'ID mata kuliah');
  const current = getCourse(db, courseId);
  if (!patch || typeof patch !== 'object') fail('Data mata kuliah tidak valid.');
  const data = patch as Partial<Course>;
  db.prepare(
    `UPDATE courses SET name = ?, code = ?, lecturer = ?, semester = ?, color = ?, schedule_json = ?, notes = ? WHERE id = ?`,
  ).run(
    data.name !== undefined ? requireString(data.name, 'Nama mata kuliah', { max: 150 }) : current.name,
    data.code !== undefined ? optionalString(data.code, 'Kode', 40) : current.code,
    data.lecturer !== undefined ? optionalString(data.lecturer, 'Dosen', 120) : current.lecturer,
    data.semester !== undefined ? optionalString(data.semester, 'Semester', 40) : current.semester,
    data.color !== undefined ? optionalString(data.color, 'Warna', 20) || '#6366f1' : current.color,
    data.schedule !== undefined ? JSON.stringify(normalizeSchedule(data.schedule)) : JSON.stringify(current.schedule),
    data.notes !== undefined ? optionalString(data.notes, 'Catatan', 5000) : current.notes,
    courseId,
  );
  return getCourse(db, courseId);
}

export function deleteCourse(db: DatabaseSync, id: unknown): { ok: true } {
  const courseId = requireId(id, 'ID mata kuliah');
  const result = db.prepare('DELETE FROM courses WHERE id = ?').run(courseId);
  if (Number(result.changes) === 0) fail('Mata kuliah tidak ditemukan.');
  return { ok: true };
}

interface MaterialRow {
  id: number;
  course_id: number;
  title: string;
  studied_on: string;
  understanding: number;
  study_minutes: number;
  notes: string;
  created_at: string;
}

function mapMaterial(row: MaterialRow): CourseMaterial {
  return {
    id: row.id,
    courseId: row.course_id,
    title: row.title,
    studiedOn: row.studied_on,
    understanding: row.understanding,
    studyMinutes: row.study_minutes,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export function listMaterials(db: DatabaseSync, courseId?: number): CourseMaterial[] {
  const rows = db
    .prepare(
      `SELECT * FROM course_materials ${courseId ? 'WHERE course_id = ?' : ''} ORDER BY studied_on DESC, id DESC`,
    )
    .all(...(courseId ? [courseId] : [])) as unknown as MaterialRow[];
  return rows.map(mapMaterial);
}

export function createMaterial(db: DatabaseSync, input: unknown): CourseMaterial {
  if (!input || typeof input !== 'object') fail('Data materi tidak valid.');
  const data = input as Partial<CourseMaterial>;
  const result = db
    .prepare(
      `INSERT INTO course_materials (course_id, title, studied_on, understanding, study_minutes, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      requireId(data.courseId, 'Mata kuliah'),
      requireString(data.title, 'Judul materi', { max: 200 }),
      typeof data.studiedOn === 'string' && dateValid(data.studiedOn) ? data.studiedOn : todayStr(),
      asInt(data.understanding, 'Pemahaman', { min: 0, max: 5, fallback: 3 }),
      asInt(data.studyMinutes, 'Waktu belajar', { min: 0, max: 1440 }),
      optionalString(data.notes, 'Catatan', 5000),
      nowIso(),
    );
  const row = db.prepare('SELECT * FROM course_materials WHERE id = ?').get(
    Number(result.lastInsertRowid),
  ) as unknown as MaterialRow;
  return mapMaterial(row);
}

export function updateMaterial(db: DatabaseSync, id: unknown, patch: unknown): CourseMaterial {
  const materialId = requireId(id, 'ID materi');
  const current = db.prepare('SELECT * FROM course_materials WHERE id = ?').get(materialId) as
    | MaterialRow
    | undefined;
  if (!current) fail('Materi tidak ditemukan.');
  if (!patch || typeof patch !== 'object') fail('Data materi tidak valid.');
  const data = patch as Partial<CourseMaterial>;
  db.prepare(
    `UPDATE course_materials SET course_id = ?, title = ?, studied_on = ?, understanding = ?, study_minutes = ?, notes = ? WHERE id = ?`,
  ).run(
    data.courseId !== undefined ? requireId(data.courseId, 'Mata kuliah') : current.course_id,
    data.title !== undefined ? requireString(data.title, 'Judul materi', { max: 200 }) : current.title,
    data.studiedOn !== undefined && dateValid(data.studiedOn) ? data.studiedOn : current.studied_on,
    data.understanding !== undefined
      ? asInt(data.understanding, 'Pemahaman', { min: 0, max: 5, fallback: 3 })
      : current.understanding,
    data.studyMinutes !== undefined
      ? asInt(data.studyMinutes, 'Waktu belajar', { min: 0, max: 1440 })
      : current.study_minutes,
    data.notes !== undefined ? optionalString(data.notes, 'Catatan', 5000) : current.notes,
    materialId,
  );
  const row = db.prepare('SELECT * FROM course_materials WHERE id = ?').get(materialId) as unknown as MaterialRow;
  return mapMaterial(row);
}

export function deleteMaterial(db: DatabaseSync, id: unknown): { ok: true } {
  const materialId = requireId(id, 'ID materi');
  const result = db.prepare('DELETE FROM course_materials WHERE id = ?').run(materialId);
  if (Number(result.changes) === 0) fail('Materi tidak ditemukan.');
  return { ok: true };
}

interface SkillRow {
  id: number;
  roadmap: string;
  name: string;
  current_level: number;
  target_level: number;
  progress_percent: number;
  study_hours: number;
  notes: string;
  position: number;
  created_at: string;
  logged_seconds: number;
}

function mapSkill(row: SkillRow): Skill {
  return {
    id: row.id,
    roadmap: row.roadmap,
    name: row.name,
    currentLevel: row.current_level,
    targetLevel: row.target_level,
    progressPercent: row.progress_percent,
    studyHours: row.study_hours,
    notes: row.notes,
    position: row.position,
    createdAt: row.created_at,
    resources: [],
    tasks: [],
    loggedMinutes: Math.round(Number(row.logged_seconds) / 60),
  };
}

export function listSkills(db: DatabaseSync): Skill[] {
  const rows = db
    .prepare(
      `SELECT s.*, (SELECT COALESCE(SUM(a.duration_seconds), 0) FROM activities a WHERE a.skill_id = s.id) AS logged_seconds
       FROM skills s ORDER BY s.roadmap, s.position, s.id`,
    )
    .all() as unknown as SkillRow[];
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const mark = ids.map(() => '?').join(',');

  const resources = plainList<{
    id: number;
    skill_id: number;
    title: string;
    url: string;
    kind: string;
  }>(db.prepare(`SELECT * FROM skill_resources WHERE skill_id IN (${mark}) ORDER BY id`).all(...ids));
  const tasks = plainList<{
    id: number;
    skill_id: number;
    title: string;
    done: number;
    created_at: string;
    completed_at: string | null;
  }>(db.prepare(`SELECT * FROM skill_tasks WHERE skill_id IN (${mark}) ORDER BY done, id`).all(...ids));

  const byId = new Map(rows.map((row) => [row.id, mapSkill(row)]));
  for (const resource of resources) {
    byId.get(resource.skill_id)?.resources.push({
      id: resource.id,
      skillId: resource.skill_id,
      title: resource.title,
      url: resource.url,
      kind: resource.kind,
    });
  }
  for (const task of tasks) {
    byId.get(task.skill_id)?.tasks.push({
      id: task.id,
      skillId: task.skill_id,
      title: task.title,
      done: task.done === 1,
      createdAt: task.created_at,
      completedAt: task.completed_at,
    });
  }
  return Array.from(byId.values());
}

export function createSkill(db: DatabaseSync, input: unknown): Skill {
  if (!input || typeof input !== 'object') fail('Data skill tidak valid.');
  const data = input as Partial<Skill>;
  const maxRow = db.prepare('SELECT COALESCE(MAX(position), -1) AS p FROM skills').get() as { p: number };
  const result = db
    .prepare(
      `INSERT INTO skills (roadmap, name, current_level, target_level, progress_percent, study_hours, notes, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      optionalString(data.roadmap, 'Roadmap', 80) || 'Umum',
      requireString(data.name, 'Nama skill', { max: 120 }),
      asInt(data.currentLevel, 'Level saat ini', { min: 0, max: 5 }),
      asInt(data.targetLevel, 'Level target', { min: 0, max: 5, fallback: 5 }),
      asInt(data.progressPercent, 'Progress', { min: 0, max: 100 }),
      Math.max(0, Number(data.studyHours ?? 0) || 0),
      optionalString(data.notes, 'Catatan', 5000),
      Number(maxRow.p) + 1,
      nowIso(),
    );
  return listSkills(db).find((skill) => skill.id === Number(result.lastInsertRowid))!;
}

export function updateSkill(db: DatabaseSync, id: unknown, patch: unknown): Skill {
  const skillId = requireId(id, 'ID skill');
  const current = listSkills(db).find((skill) => skill.id === skillId);
  if (!current) fail('Skill tidak ditemukan.');
  if (!patch || typeof patch !== 'object') fail('Data skill tidak valid.');
  const data = patch as Partial<Skill>;
  db.prepare(
    `UPDATE skills SET roadmap = ?, name = ?, current_level = ?, target_level = ?, progress_percent = ?, study_hours = ?, notes = ? WHERE id = ?`,
  ).run(
    data.roadmap !== undefined ? optionalString(data.roadmap, 'Roadmap', 80) || 'Umum' : current.roadmap,
    data.name !== undefined ? requireString(data.name, 'Nama skill', { max: 120 }) : current.name,
    data.currentLevel !== undefined
      ? asInt(data.currentLevel, 'Level saat ini', { min: 0, max: 5 })
      : current.currentLevel,
    data.targetLevel !== undefined
      ? asInt(data.targetLevel, 'Level target', { min: 0, max: 5, fallback: 5 })
      : current.targetLevel,
    data.progressPercent !== undefined
      ? asInt(data.progressPercent, 'Progress', { min: 0, max: 100 })
      : current.progressPercent,
    data.studyHours !== undefined ? Math.max(0, Number(data.studyHours) || 0) : current.studyHours,
    data.notes !== undefined ? optionalString(data.notes, 'Catatan', 5000) : current.notes,
    skillId,
  );
  return listSkills(db).find((skill) => skill.id === skillId)!;
}

export function deleteSkill(db: DatabaseSync, id: unknown): { ok: true } {
  const skillId = requireId(id, 'ID skill');
  const result = db.prepare('DELETE FROM skills WHERE id = ?').run(skillId);
  if (Number(result.changes) === 0) fail('Skill tidak ditemukan.');
  return { ok: true };
}

export function addSkillResource(db: DatabaseSync, input: unknown): SkillResource {
  if (!input || typeof input !== 'object') fail('Data resource tidak valid.');
  const data = input as Partial<SkillResource>;
  const result = db
    .prepare('INSERT INTO skill_resources (skill_id, title, url, kind) VALUES (?, ?, ?, ?)')
    .run(
      requireId(data.skillId, 'Skill'),
      requireString(data.title, 'Judul resource', { max: 200 }),
      optionalString(data.url, 'URL', 1000),
      optionalString(data.kind, 'Jenis', 40) || 'link',
    );
  const row = db.prepare('SELECT * FROM skill_resources WHERE id = ?').get(
    Number(result.lastInsertRowid),
  ) as any;
  return {
    id: row.id,
    skillId: row.skill_id,
    title: row.title,
    url: row.url,
    kind: row.kind,
  };
}

export function deleteSkillResource(db: DatabaseSync, id: unknown): { ok: true } {
  const result = db.prepare('DELETE FROM skill_resources WHERE id = ?').run(requireId(id, 'ID resource'));
  if (Number(result.changes) === 0) fail('Resource tidak ditemukan.');
  return { ok: true };
}

export function addSkillTask(db: DatabaseSync, input: unknown): SkillTask {
  if (!input || typeof input !== 'object') fail('Data task skill tidak valid.');
  const data = input as { skillId?: number; title?: string };
  const result = db
    .prepare('INSERT INTO skill_tasks (skill_id, title, done, created_at) VALUES (?, ?, 0, ?)')
    .run(requireId(data.skillId, 'Skill'), requireString(data.title, 'Judul task', { max: 200 }), nowIso());
  const row = db.prepare('SELECT * FROM skill_tasks WHERE id = ?').get(
    Number(result.lastInsertRowid),
  ) as any;
  return {
    id: row.id,
    skillId: row.skill_id,
    title: row.title,
    done: row.done === 1,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

export function toggleSkillTask(db: DatabaseSync, id: unknown, done?: unknown): SkillTask {
  const taskId = requireId(id, 'ID task skill');
  const current = db.prepare('SELECT * FROM skill_tasks WHERE id = ?').get(taskId) as any;
  if (!current) fail('Task skill tidak ditemukan.');
  const next = done === undefined ? (current.done === 1 ? 0 : 1) : done ? 1 : 0;
  db.prepare('UPDATE skill_tasks SET done = ?, completed_at = ? WHERE id = ?').run(
    next,
    next ? nowIso() : null,
    taskId,
  );
  return {
    id: current.id,
    skillId: current.skill_id,
    title: current.title,
    done: next === 1,
    createdAt: current.created_at,
    completedAt: next ? nowIso() : null,
  };
}

export function deleteSkillTask(db: DatabaseSync, id: unknown): { ok: true } {
  const result = db.prepare('DELETE FROM skill_tasks WHERE id = ?').run(requireId(id, 'ID task skill'));
  if (Number(result.changes) === 0) fail('Task skill tidak ditemukan.');
  return { ok: true };
}
