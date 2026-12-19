import { app, BrowserWindow, dialog, ipcMain, Notification, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import type { IpcMainInvokeEvent } from 'electron';
import { todayStr } from '../shared/dates';
import {
  closeDatabase,
  getDb,
  getDbPath,
  openDatabase,
  schemaVersion,
} from './db';
import { getBootstrap } from './services/meta';
import { getSettings, updateSettings } from './lib/util';
import { getDashboard } from './services/dashboard';
import {
  addSubtask,
  createTask,
  deleteSubtask,
  deleteTask,
  getTask,
  listTags,
  listTasks,
  rescheduleTask,
  setTaskArchived,
  taskHistory,
  toggleSubtask,
  updateTask,
  completeTask,
} from './services/tasks';
import {
  cancelTimer,
  createActivity,
  deleteActivity,
  getActiveTimer,
  listActivities,
  recentActivityNames,
  startTimer,
  stopTimer,
  updateActivity,
  activityFacets,
} from './services/activities';
import {
  cancelFocus,
  deleteFocusSession,
  finishFocus,
  focusTotals,
  getActiveFocus,
  listFocusSessions,
  startFocus,
} from './services/focus';
import {
  createHabit,
  deleteHabit,
  habitLogsInRange,
  listHabits,
  setHabitLog,
  toggleHabit,
  updateHabit,
} from './services/habits';
import {
  addSkillResource,
  addSkillTask,
  createCourse,
  createMaterial,
  createSkill,
  deleteCourse,
  deleteMaterial,
  deleteSkill,
  deleteSkillResource,
  deleteSkillTask,
  listCourses,
  listMaterials,
  listSkills,
  toggleSkillTask,
  updateCourse,
  updateMaterial,
  updateSkill,
} from './services/learning';
import {
  addMilestone,
  createProject,
  deleteMilestone,
  deleteProject,
  listProjects,
  updateMilestone,
  updateProject,
} from './services/projects';
import { createEvent, deleteEvent, listEvents, updateEvent } from './services/events';
import {
  getDailyTarget,
  getReview,
  listReviews,
  saveReview,
  setDailyTarget,
} from './services/reviews';
import { getMonthlyAnalytics, getRangeAnalytics, realityCheck } from './services/analytics';
import { buildCsvFiles, buildExport, importExport, resetUserData } from './services/data';

type Handler = (payload: any, event: IpcMainInvokeEvent) => unknown;

function windowFor(event: IpcMainInvokeEvent): BrowserWindow | null {
  return BrowserWindow.fromWebContents(event.sender);
}

async function saveDialog(
  event: IpcMainInvokeEvent,
  options: Electron.SaveDialogOptions,
): Promise<Electron.SaveDialogReturnValue> {
  const win = windowFor(event);
  return win ? dialog.showSaveDialog(win, options) : dialog.showSaveDialog(options);
}

async function openDialog(
  event: IpcMainInvokeEvent,
  options: Electron.OpenDialogOptions,
): Promise<Electron.OpenDialogReturnValue> {
  const win = windowFor(event);
  return win ? dialog.showOpenDialog(win, options) : dialog.showOpenDialog(options);
}

function documentsDir(): string {
  try {
    return app.getPath('documents');
  } catch {
    return app.getPath('home');
  }
}

function sqlQuote(value: string): string {
  return value.replace(/'/g, "''");
}

const routes: Record<string, Handler> = {
  'meta.get': () => getBootstrap(getDb()),

  'settings.get': () => getSettings(getDb()),
  'settings.update': (payload) => updateSettings(getDb(), payload),

  'dashboard.get': () => getDashboard(getDb()),

  'tasks.list': (payload) => listTasks(getDb(), payload ?? {}),
  'tasks.get': (payload) => getTask(getDb(), payload.id),
  'tasks.create': (payload) => createTask(getDb(), payload),
  'tasks.update': (payload) => updateTask(getDb(), payload.id, payload.patch),
  'tasks.complete': (payload) => completeTask(getDb(), payload.id, payload.actualMinutes),
  'tasks.delete': (payload) => deleteTask(getDb(), payload.id),
  'tasks.archive': (payload) => setTaskArchived(getDb(), payload.id, payload.archived),
  'tasks.reschedule': (payload) =>
    rescheduleTask(getDb(), payload.id, payload.deadline, payload.note),
  'tasks.history': (payload) => taskHistory(getDb(), payload.id),
  'tasks.addSubtask': (payload) => addSubtask(getDb(), payload.taskId, payload.title),
  'tasks.toggleSubtask': (payload) => toggleSubtask(getDb(), payload.id, payload.done),
  'tasks.deleteSubtask': (payload) => deleteSubtask(getDb(), payload.id),
  'tasks.tags': () => listTags(getDb()),

  'activities.list': (payload) => listActivities(getDb(), payload ?? {}),
  'activities.create': (payload) => createActivity(getDb(), payload),
  'activities.update': (payload) => updateActivity(getDb(), payload.id, payload.patch),
  'activities.delete': (payload) => deleteActivity(getDb(), payload.id),
  'activities.active': () => getActiveTimer(getDb()),
  'activities.start': (payload) => startTimer(getDb(), payload),
  'activities.stop': (payload) => stopTimer(getDb(), payload ?? {}),
  'activities.cancel': () => cancelTimer(getDb()),
  'activities.facets': () => activityFacets(getDb()),
  'activities.recent': () => recentActivityNames(getDb()),

  'focus.active': () => getActiveFocus(getDb()),
  'focus.start': (payload) => startFocus(getDb(), payload),
  'focus.finish': (payload) => finishFocus(getDb(), payload),
  'focus.cancel': () => cancelFocus(getDb()),
  'focus.history': (payload) => listFocusSessions(getDb(), payload ?? {}),
  'focus.totals': () => focusTotals(getDb()),
  'focus.delete': (payload) => deleteFocusSession(getDb(), payload.id),

  'habits.list': (payload) => listHabits(getDb(), Boolean(payload?.includeArchived)),
  'habits.create': (payload) => createHabit(getDb(), payload),
  'habits.update': (payload) => updateHabit(getDb(), payload.id, payload.patch),
  'habits.delete': (payload) => deleteHabit(getDb(), payload.id),
  'habits.toggle': (payload) => toggleHabit(getDb(), payload.id, payload.date),
  'habits.setLog': (payload) =>
    setHabitLog(getDb(), payload.id, payload.date, payload.completed, payload.note),
  'habits.logs': (payload) =>
    habitLogsInRange(getDb(), payload.from, payload.to, payload.habitId),

  'courses.list': () => listCourses(getDb()),
  'courses.create': (payload) => createCourse(getDb(), payload),
  'courses.update': (payload) => updateCourse(getDb(), payload.id, payload.patch),
  'courses.delete': (payload) => deleteCourse(getDb(), payload.id),
  'materials.list': (payload) => listMaterials(getDb(), payload?.courseId),
  'materials.create': (payload) => createMaterial(getDb(), payload),
  'materials.update': (payload) => updateMaterial(getDb(), payload.id, payload.patch),
  'materials.delete': (payload) => deleteMaterial(getDb(), payload.id),

  'skills.list': () => listSkills(getDb()),
  'skills.create': (payload) => createSkill(getDb(), payload),
  'skills.update': (payload) => updateSkill(getDb(), payload.id, payload.patch),
  'skills.delete': (payload) => deleteSkill(getDb(), payload.id),
  'skills.addResource': (payload) => addSkillResource(getDb(), payload),
  'skills.deleteResource': (payload) => deleteSkillResource(getDb(), payload.id),
  'skills.addTask': (payload) => addSkillTask(getDb(), payload),
  'skills.toggleTask': (payload) => toggleSkillTask(getDb(), payload.id, payload.done),
  'skills.deleteTask': (payload) => deleteSkillTask(getDb(), payload.id),

  'projects.list': () => listProjects(getDb()),
  'projects.create': (payload) => createProject(getDb(), payload),
  'projects.update': (payload) => updateProject(getDb(), payload.id, payload.patch),
  'projects.delete': (payload) => deleteProject(getDb(), payload.id),
  'projects.addMilestone': (payload) => addMilestone(getDb(), payload),
  'projects.updateMilestone': (payload) => updateMilestone(getDb(), payload.id, payload.patch),
  'projects.deleteMilestone': (payload) => deleteMilestone(getDb(), payload.id),

  'events.list': (payload) =>
    listEvents(getDb(), payload.from, payload.to, payload.includeCourses !== false),
  'events.create': (payload) => createEvent(getDb(), payload),
  'events.update': (payload) => updateEvent(getDb(), payload.id, payload.patch),
  'events.delete': (payload) => deleteEvent(getDb(), payload.id),

  'reviews.get': (payload) => getReview(getDb(), payload.type, payload.periodStart),
  'reviews.save': (payload) => saveReview(getDb(), payload.type, payload.periodStart, payload.payload),
  'reviews.list': (payload) => listReviews(getDb(), payload.type, payload.limit),

  'targets.get': (payload) => getDailyTarget(getDb(), payload.date),
  'targets.set': (payload) => setDailyTarget(getDb(), payload),

  'analytics.range': (payload) => getRangeAnalytics(getDb(), payload.from, payload.to),
  'analytics.monthly': (payload) => getMonthlyAnalytics(getDb(), payload.month),
  'analytics.reality': (payload) => realityCheck(getDb(), payload?.days ?? 30),

  'data.exportJson': async (payload, event) => {
    const result = await saveDialog(event, {
      title: 'Export data LifeOS ke JSON',
      defaultPath: path.join(documentsDir(), `lifeos-export-${todayStr()}.json`),
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, message: 'Export dibatalkan.' };
    const data = buildExport(getDb(), schemaVersion());
    fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2), 'utf8');
    const rows = Object.values(data.data).reduce((sum, list) => sum + list.length, 0);
    return {
      ok: true,
      path: result.filePath,
      rows,
      message: `Data berhasil diexport (${rows} baris).`,
    };
  },

  'data.exportCsv': async (payload, event) => {
    const result = await openDialog(event, {
      title: 'Pilih folder untuk export CSV',
      properties: ['openDirectory', 'createDirectory'],
      defaultPath: documentsDir(),
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, message: 'Export dibatalkan.' };
    }
    const dir = result.filePaths[0]!;
    const files = buildCsvFiles(getDb());
    const written: string[] = [];
    for (const [name, content] of Object.entries(files)) {
      const target = path.join(dir, name);
      fs.writeFileSync(target, content, 'utf8');
      written.push(target);
    }
    return {
      ok: true,
      path: dir,
      files: written,
      message: `${written.length} file CSV berhasil disimpan.`,
    };
  },

  'data.backup': async (payload, event) => {
    const result = await saveDialog(event, {
      title: 'Backup database LifeOS',
      defaultPath: path.join(documentsDir(), `lifeos-backup-${todayStr()}.db`),
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    });
    if (result.canceled || !result.filePath) return { ok: false, message: 'Backup dibatalkan.' };
    if (fs.existsSync(result.filePath)) fs.unlinkSync(result.filePath);
    getDb().exec(`VACUUM INTO '${sqlQuote(result.filePath)}'`);
    return { ok: true, path: result.filePath, message: 'Backup database berhasil dibuat.' };
  },

  'data.restore': async (payload, event) => {
    const result = await openDialog(event, {
      title: 'Pilih file backup database',
      properties: ['openFile'],
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, message: 'Restore dibatalkan.' };
    }
    const source = result.filePaths[0]!;
    const header = Buffer.alloc(16);
    const fd = fs.openSync(source, 'r');
    try {
      fs.readSync(fd, header, 0, 16, 0);
    } finally {
      fs.closeSync(fd);
    }
    if (header.toString('utf8') !== 'SQLite format 3\u0000') {
      throw new Error('File yang dipilih bukan database SQLite yang valid.');
    }

    const target = getDbPath();
    closeDatabase();
    const safety = `${target}.before-restore-${Date.now()}.bak`;
    fs.copyFileSync(target, safety);
    try {
      for (const suffix of ['-wal', '-shm']) {
        const sidecar = `${target}${suffix}`;
        if (fs.existsSync(sidecar)) fs.unlinkSync(sidecar);
      }
      fs.copyFileSync(source, target);
      openDatabase(target);
      getDb().prepare('SELECT COUNT(*) AS c FROM tasks').get();
      return {
        ok: true,
        path: source,
        message: `Database berhasil dipulihkan. Salinan database lama disimpan di ${safety}.`,
      };
    } catch (error) {
      closeDatabase();
      fs.copyFileSync(safety, target);
      openDatabase(target);
      throw new Error(`Restore gagal: ${(error as Error).message}. Database lama dikembalikan.`);
    }
  },

  'data.importJson': async (payload, event) => {
    const result = await openDialog(event, {
      title: 'Import data LifeOS dari JSON',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, message: 'Import dibatalkan.' };
    }
    const source = result.filePaths[0]!;
    const stat = fs.statSync(source);
    if (stat.size > 100 * 1024 * 1024) throw new Error('File terlalu besar (maksimal 100 MB).');
    const parsed = JSON.parse(fs.readFileSync(source, 'utf8'));
    const imported = importExport(getDb(), parsed);
    const total = Object.values(imported).reduce((sum, count) => sum + count, 0);
    return {
      ok: true,
      imported,
      message: `Import selesai (${total} baris). Data lama diganti dengan data dari file.`,
    };
  },

  'data.reset': () => {
    resetUserData(getDb());
    return { ok: true, message: 'Semua data pengguna dihapus. Pengaturan dan kategori tetap disimpan.' };
  },

  notify: (payload) => {
    const settings = getSettings(getDb());
    if (!settings.notifications) return { ok: false };
    if (!Notification.isSupported()) return { ok: false };
    new Notification({
      title: String(payload?.title ?? 'LifeOS'),
      body: String(payload?.body ?? ''),
      silent: false,
    }).show();
    return { ok: true };
  },

  openExternal: async (payload) => {
    const url = String(payload?.url ?? '');
    if (!/^https?:\/\//i.test(url)) throw new Error('URL tidak diizinkan.');
    await shell.openExternal(url);
    return { ok: true };
  },

  'app.info': () => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    platform: `${process.platform} ${process.arch}`,
    dbPath: getDbPath(),
    schemaVersion: schemaVersion(),
    userData: app.getPath('userData'),
  }),
};

export function registerIpc(): void {
  ipcMain.handle('lifeos:api', async (event, action: unknown, payload: unknown) => {
    if (typeof action !== 'string' || !routes[action]) {
      throw new Error(`Aksi tidak dikenal: ${String(action)}`);
    }
    return routes[action](payload, event);
  });
}
