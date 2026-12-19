import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { closeDatabase, openDatabase } from '../electron/db';
import { addDays, todayStr } from '../shared/dates';
import {
  addSkillTask,
  createCourse,
  createMaterial,
  createSkill,
  getCourse,
  listCourses,
  listMaterials,
  listSkills,
  toggleSkillTask,
  updateSkill,
} from '../electron/services/learning';
import {
  addMilestone,
  createProject,
  getProject,
  updateMilestone,
} from '../electron/services/projects';
import { createEvent, listEvents } from '../electron/services/events';
import { completeTask, createTask } from '../electron/services/tasks';
import {
  getDailyTarget,
  getReview,
  saveReview,
  setDailyTarget,
} from '../electron/services/reviews';

let dir = '';

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'lifeos-panels-'));
  openDatabase(path.join(dir, 'lifeos.db'));
});

afterEach(() => {
  closeDatabase();
  rmSync(dir, { recursive: true, force: true });
});

test('course schedules appear as weekly class events in the calendar range', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const course = createCourse(db, {
    name: 'Basis Data',
    code: 'IF2230',
    color: '#22d3ee',
    schedule: [{ day: 3, start: '09:00', end: '11:00', room: 'Lab 2' }],
  });

  const events = listEvents(db, '2026-01-05', '2026-01-18');

  assert.equal(course.schedule[0]?.day, 3);
  const classes = events.filter((event) => event.source === 'course');
  assert.equal(classes.length, 2, 'two Wednesdays in the range');
  assert.ok(classes.every((event) => event.courseId === course.id));
  assert.equal(classes[0]?.startAt, '2026-01-07T09:00:00');
  assert.equal(classes[0]?.endAt, '2026-01-07T11:00:00');
  assert.equal(classes[0]?.location, 'Lab 2');
});

test('weekly personal events expand and respect recurrence end', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  createEvent(db, {
    title: 'Latihan problem solving',
    type: 'study',
    startAt: '2026-01-06T19:00:00',
    endAt: '2026-01-06T20:00:00',
    recurrence: 'weekly',
    recurrenceEnd: '2026-01-20',
  });

  const events = listEvents(db, '2026-01-01', '2026-02-01', false).filter(
    (event) => event.source === 'event',
  );

  assert.deepEqual(
    events.map((event) => event.startAt),
    ['2026-01-06T19:00:00', '2026-01-13T19:00:00', '2026-01-20T19:00:00'],
  );
});

test('materials add study time and understanding to a course', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const course = createCourse(db, { name: 'Algoritma' });
  createMaterial(db, {
    courseId: course.id,
    title: 'Divide and conquer',
    studiedOn: todayStr(),
    studyMinutes: 45,
    understanding: 4,
    notes: 'Masih perlu latihan',
  });
  createMaterial(db, {
    courseId: course.id,
    title: 'Dynamic programming',
    studiedOn: addDays(todayStr(), -1),
    studyMinutes: 30,
    understanding: 2,
  });

  const updated = getCourse(db, course.id);
  const materials = listMaterials(db, course.id);

  assert.equal(updated.studyMinutes, 75);
  assert.equal(updated.materialCount, 2);
  assert.equal(materials.length, 2);
  assert.ok(materials.some((material) => material.title === 'Divide and conquer'));

  const empty = listCourses(db).find((item) => item.id === course.id)!;
  assert.equal(empty.studyMinutes, 75);
});

test('project progress combines completed tasks and milestones', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const project = createProject(db, {
    name: 'Portfolio Data',
    status: 'active',
    techStack: 'Python, SQL, Airflow',
  });
  const milestone = addMilestone(db, {
    projectId: project.id,
    title: 'Pipeline pertama',
    dueDate: addDays(todayStr(), 10),
  });
  const first = createTask(db, { title: 'Bangun ETL', projectId: project.id });
  createTask(db, { title: 'Dokumentasi', projectId: project.id });
  completeTask(db, first.id);

  updateMilestone(db, milestone.id, { status: 'completed' });
  const after = getProject(db, project.id);

  assert.equal(after.taskCount, 2);
  assert.equal(after.doneTaskCount, 1);
  assert.equal(after.milestones[0]?.status, 'completed');
  assert.ok(after.progress > 0);
  assert.ok(after.progress <= 100);
});

test('skill roadmap tasks toggle and manual progress is respected', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));
  const skill = createSkill(db, {
    roadmap: 'Problem Solving',
    name: 'Dynamic Programming',
    currentLevel: 1,
    targetLevel: 4,
    progressPercent: 20,
  });
  const task = addSkillTask(db, { skillId: skill.id, title: 'Latihan 10 soal DP' });

  const done = toggleSkillTask(db, task.id);
  assert.equal(done.done, true);
  assert.ok(done.completedAt);

  const updated = updateSkill(db, skill.id, { progressPercent: 45, studyHours: 6 });
  assert.equal(updated.progressPercent, 45);
  assert.equal(updated.studyHours, 6);

  const fromList = listSkills(db).find((item) => item.id === skill.id)!;
  assert.equal(fromList.progressPercent, 45);
  assert.equal(fromList.currentLevel, 1, 'completing a task never claims mastery');
  assert.equal(fromList.tasks[0]?.done, true);
});

test('reviews upsert per period and daily targets clamp values', () => {
  const db = openDatabase(path.join(dir, 'lifeos.db'));

  saveReview(db, 'weekly', '2026-01-05', { answers: { win: 'Belajar rutin', next: 'Tiga prioritas' } });
  saveReview(db, 'weekly', '2026-01-05', { answers: { win: 'Belajar rutin dan olahraga' } });

  const review = getReview(db, 'weekly', '2026-01-05');
  assert.ok(review);
  assert.deepEqual(review!.payload, { answers: { win: 'Belajar rutin dan olahraga' } });

  const target = setDailyTarget(db, {
    date: '2026-01-05',
    studyMinutes: 30,
    tasksTarget: 2,
    habitTargetPct: 60,
    note: 'Hari ringan',
  });
  assert.equal(target.studyMinutes, 30);

  const loaded = getDailyTarget(db, '2026-01-05');
  assert.equal(loaded?.tasksTarget, 2);
  assert.equal(loaded?.note, 'Hari ringan');
  assert.equal(getDailyTarget(db, 'not-a-date'), null);
});
