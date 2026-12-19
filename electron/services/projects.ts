import type { DatabaseSync } from 'node:sqlite';
import type { Milestone, MilestoneStatus, Project, ProjectStatus } from '../../shared/types';
import { dateValid, nowIso } from '../../shared/dates';
import {
  asEnum,
  fail,
  optionalString,
  plainList,
  requireId,
  requireString,
} from '../lib/util';

export const PROJECT_STATUSES = ['planning', 'active', 'paused', 'completed', 'archived'] as const;
const MILESTONE_STATUSES = ['pending', 'in_progress', 'completed'] as const;

function normalizeDate(value: unknown, field: string): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !dateValid(value)) fail(`${field} tidak valid.`);
  return value;
}

interface ProjectRow {
  id: number;
  name: string;
  description: string;
  category: string;
  start_date: string | null;
  target_date: string | null;
  status: ProjectStatus;
  tech_stack: string;
  notes: string;
  created_at: string;
  task_count: number;
  done_task_count: number;
  milestone_count: number;
  done_milestone_count: number;
}

function mapProject(row: ProjectRow): Project {
  const taskProgress =
    Number(row.task_count) > 0 ? Number(row.done_task_count) / Number(row.task_count) : null;
  const milestoneProgress =
    Number(row.milestone_count) > 0
      ? Number(row.done_milestone_count) / Number(row.milestone_count)
      : null;
  const progress = Math.round(((taskProgress ?? milestoneProgress ?? 0) * 100));
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    startDate: row.start_date,
    targetDate: row.target_date,
    status: row.status,
    techStack: row.tech_stack,
    notes: row.notes,
    createdAt: row.created_at,
    milestones: [],
    taskCount: Number(row.task_count),
    doneTaskCount: Number(row.done_task_count),
    progress,
  };
}

const PROJECT_SELECT = `
  SELECT p.*,
    (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.archived = 0) AS task_count,
    (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.archived = 0 AND t.status = 'completed') AS done_task_count,
    (SELECT COUNT(*) FROM milestones m WHERE m.project_id = p.id) AS milestone_count,
    (SELECT COUNT(*) FROM milestones m WHERE m.project_id = p.id AND m.status = 'completed') AS done_milestone_count
  FROM projects p
`;

export function listProjects(db: DatabaseSync): Project[] {
  const rows = plainList<ProjectRow>(
    db
      .prepare(
        `${PROJECT_SELECT} ORDER BY CASE p.status WHEN 'active' THEN 0 WHEN 'planning' THEN 1 WHEN 'paused' THEN 2 WHEN 'completed' THEN 3 ELSE 4 END, p.created_at DESC`,
      )
      .all(),
  );
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const mark = ids.map(() => '?').join(',');
  const milestones = plainList<{
    id: number;
    project_id: number;
    title: string;
    due_date: string | null;
    status: MilestoneStatus;
    position: number;
  }>(
    db
      .prepare(`SELECT * FROM milestones WHERE project_id IN (${mark}) ORDER BY position, id`)
      .all(...ids),
  );
  const byId = new Map(rows.map((row) => [row.id, mapProject(row)]));
  for (const milestone of milestones) {
    byId.get(milestone.project_id)?.milestones.push({
      id: milestone.id,
      projectId: milestone.project_id,
      title: milestone.title,
      dueDate: milestone.due_date,
      status: milestone.status,
      position: milestone.position,
    });
  }
  return Array.from(byId.values());
}

export function getProject(db: DatabaseSync, id: unknown): Project {
  const projectId = requireId(id, 'ID proyek');
  const project = listProjects(db).find((item) => item.id === projectId);
  if (!project) fail('Proyek tidak ditemukan.');
  return project;
}

export function createProject(db: DatabaseSync, input: unknown): Project {
  if (!input || typeof input !== 'object') fail('Data proyek tidak valid.');
  const data = input as Partial<Project>;
  const result = db
    .prepare(
      `INSERT INTO projects (name, description, category, start_date, target_date, status, tech_stack, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      requireString(data.name, 'Nama proyek', { max: 150 }),
      optionalString(data.description, 'Deskripsi', 10000),
      optionalString(data.category, 'Kategori', 80),
      normalizeDate(data.startDate, 'Tanggal mulai'),
      normalizeDate(data.targetDate, 'Target selesai'),
      asEnum(data.status, PROJECT_STATUSES, 'Status', 'planning'),
      optionalString(data.techStack, 'Tech stack', 500),
      optionalString(data.notes, 'Catatan', 10000),
      nowIso(),
      nowIso(),
    );
  return getProject(db, Number(result.lastInsertRowid));
}

export function updateProject(db: DatabaseSync, id: unknown, patch: unknown): Project {
  const projectId = requireId(id, 'ID proyek');
  const current = getProject(db, projectId);
  if (!patch || typeof patch !== 'object') fail('Data proyek tidak valid.');
  const data = patch as Partial<Project>;
  db.prepare(
    `UPDATE projects SET name = ?, description = ?, category = ?, start_date = ?, target_date = ?, status = ?, tech_stack = ?, notes = ?, updated_at = ? WHERE id = ?`,
  ).run(
    data.name !== undefined ? requireString(data.name, 'Nama proyek', { max: 150 }) : current.name,
    data.description !== undefined
      ? optionalString(data.description, 'Deskripsi', 10000)
      : current.description,
    data.category !== undefined ? optionalString(data.category, 'Kategori', 80) : current.category,
    data.startDate !== undefined ? normalizeDate(data.startDate, 'Tanggal mulai') : current.startDate,
    data.targetDate !== undefined ? normalizeDate(data.targetDate, 'Target selesai') : current.targetDate,
    data.status !== undefined ? asEnum(data.status, PROJECT_STATUSES, 'Status', 'planning') : current.status,
    data.techStack !== undefined ? optionalString(data.techStack, 'Tech stack', 500) : current.techStack,
    data.notes !== undefined ? optionalString(data.notes, 'Catatan', 10000) : current.notes,
    nowIso(),
    projectId,
  );
  return getProject(db, projectId);
}

export function deleteProject(db: DatabaseSync, id: unknown): { ok: true } {
  const projectId = requireId(id, 'ID proyek');
  const result = db.prepare('DELETE FROM projects WHERE id = ?').run(projectId);
  if (Number(result.changes) === 0) fail('Proyek tidak ditemukan.');
  return { ok: true };
}

export function addMilestone(db: DatabaseSync, input: unknown): Milestone {
  if (!input || typeof input !== 'object') fail('Data milestone tidak valid.');
  const data = input as Partial<Milestone>;
  const projectId = requireId(data.projectId, 'Proyek');
  const maxRow = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS p FROM milestones WHERE project_id = ?')
    .get(projectId) as { p: number };
  const result = db
    .prepare(
      'INSERT INTO milestones (project_id, title, due_date, status, position) VALUES (?, ?, ?, ?, ?)',
    )
    .run(
      projectId,
      requireString(data.title, 'Judul milestone', { max: 200 }),
      normalizeDate(data.dueDate, 'Tanggal milestone'),
      asEnum(data.status, MILESTONE_STATUSES, 'Status milestone', 'pending'),
      Number(maxRow.p) + 1,
    );
  const row = db.prepare('SELECT * FROM milestones WHERE id = ?').get(
    Number(result.lastInsertRowid),
  ) as any;
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    dueDate: row.due_date,
    status: row.status,
    position: row.position,
  };
}

export function updateMilestone(db: DatabaseSync, id: unknown, patch: unknown): Milestone {
  const milestoneId = requireId(id, 'ID milestone');
  const current = db.prepare('SELECT * FROM milestones WHERE id = ?').get(milestoneId) as any;
  if (!current) fail('Milestone tidak ditemukan.');
  if (!patch || typeof patch !== 'object') fail('Data milestone tidak valid.');
  const data = patch as Partial<Milestone>;
  db.prepare('UPDATE milestones SET title = ?, due_date = ?, status = ? WHERE id = ?').run(
    data.title !== undefined ? requireString(data.title, 'Judul milestone', { max: 200 }) : current.title,
    data.dueDate !== undefined
      ? normalizeDate(data.dueDate, 'Tanggal milestone')
      : current.due_date,
    data.status !== undefined
      ? asEnum(data.status, MILESTONE_STATUSES, 'Status milestone', 'pending')
      : current.status,
    milestoneId,
  );
  const row = db.prepare('SELECT * FROM milestones WHERE id = ?').get(milestoneId) as any;
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    dueDate: row.due_date,
    status: row.status,
    position: row.position,
  };
}

export function deleteMilestone(db: DatabaseSync, id: unknown): { ok: true } {
  const result = db.prepare('DELETE FROM milestones WHERE id = ?').run(requireId(id, 'ID milestone'));
  if (Number(result.changes) === 0) fail('Milestone tidak ditemukan.');
  return { ok: true };
}
