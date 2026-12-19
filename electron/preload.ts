import { contextBridge, ipcRenderer } from 'electron';
import type { LifeOsApi } from '../shared/api';

const call = <T>(action: string, payload?: unknown): Promise<T> =>
  ipcRenderer.invoke('lifeos:api', action, payload) as Promise<T>;

const api: LifeOsApi = {
  meta: {
    get: () => call('meta.get'),
  },
  settings: {
    get: () => call('settings.get'),
    update: (patch) => call('settings.update', patch),
  },
  dashboard: {
    get: () => call('dashboard.get'),
  },
  tasks: {
    list: (filters) => call('tasks.list', filters),
    get: (id) => call('tasks.get', { id }),
    create: (input) => call('tasks.create', input),
    update: (id, patch) => call('tasks.update', { id, patch }),
    complete: (id, actualMinutes) => call('tasks.complete', { id, actualMinutes }),
    delete: (id) => call('tasks.delete', { id }),
    archive: (id, archived) => call('tasks.archive', { id, archived }),
    reschedule: (id, deadline, note) => call('tasks.reschedule', { id, deadline, note }),
    history: (id) => call('tasks.history', { id }),
    addSubtask: (taskId, title) => call('tasks.addSubtask', { taskId, title }),
    toggleSubtask: (id, done) => call('tasks.toggleSubtask', { id, done }),
    deleteSubtask: (id) => call('tasks.deleteSubtask', { id }),
    tags: () => call('tasks.tags'),
  },
  activities: {
    list: (filters) => call('activities.list', filters),
    create: (input) => call('activities.create', input),
    update: (id, patch) => call('activities.update', { id, patch }),
    delete: (id) => call('activities.delete', { id }),
    active: () => call('activities.active'),
    start: (input) => call('activities.start', input),
    stop: (payload) => call('activities.stop', payload),
    cancel: () => call('activities.cancel'),
    facets: () => call('activities.facets'),
    recent: () => call('activities.recent'),
  },
  focus: {
    active: () => call('focus.active'),
    start: (input) => call('focus.start', input),
    finish: (payload) => call('focus.finish', payload),
    cancel: () => call('focus.cancel'),
    history: (filters) => call('focus.history', filters),
    totals: () => call('focus.totals'),
    delete: (id) => call('focus.delete', { id }),
  },
  habits: {
    list: (includeArchived) => call('habits.list', { includeArchived }),
    create: (input) => call('habits.create', input),
    update: (id, patch) => call('habits.update', { id, patch }),
    delete: (id) => call('habits.delete', { id }),
    toggle: (id, date) => call('habits.toggle', { id, date }),
    setLog: (id, date, completed, note) => call('habits.setLog', { id, date, completed, note }),
    logs: (from, to, habitId) => call('habits.logs', { from, to, habitId }),
  },
  courses: {
    list: () => call('courses.list'),
    create: (input) => call('courses.create', input),
    update: (id, patch) => call('courses.update', { id, patch }),
    delete: (id) => call('courses.delete', { id }),
  },
  materials: {
    list: (courseId) => call('materials.list', { courseId }),
    create: (input) => call('materials.create', input),
    update: (id, patch) => call('materials.update', { id, patch }),
    delete: (id) => call('materials.delete', { id }),
  },
  skills: {
    list: () => call('skills.list'),
    create: (input) => call('skills.create', input),
    update: (id, patch) => call('skills.update', { id, patch }),
    delete: (id) => call('skills.delete', { id }),
    addResource: (input) => call('skills.addResource', input),
    deleteResource: (id) => call('skills.deleteResource', { id }),
    addTask: (input) => call('skills.addTask', input),
    toggleTask: (id, done) => call('skills.toggleTask', { id, done }),
    deleteTask: (id) => call('skills.deleteTask', { id }),
  },
  projects: {
    list: () => call('projects.list'),
    create: (input) => call('projects.create', input),
    update: (id, patch) => call('projects.update', { id, patch }),
    delete: (id) => call('projects.delete', { id }),
    addMilestone: (input) => call('projects.addMilestone', input),
    updateMilestone: (id, patch) => call('projects.updateMilestone', { id, patch }),
    deleteMilestone: (id) => call('projects.deleteMilestone', { id }),
  },
  events: {
    list: (from, to, includeCourses) => call('events.list', { from, to, includeCourses }),
    create: (input) => call('events.create', input),
    update: (id, patch) => call('events.update', { id, patch }),
    delete: (id) => call('events.delete', { id }),
  },
  reviews: {
    get: (type, periodStart) => call('reviews.get', { type, periodStart }),
    save: (type, periodStart, payload) => call('reviews.save', { type, periodStart, payload }),
    list: (type, limit) => call('reviews.list', { type, limit }),
  },
  targets: {
    get: (date) => call('targets.get', { date }),
    set: (input) => call('targets.set', input),
  },
  analytics: {
    range: (from, to) => call('analytics.range', { from, to }),
    monthly: (month) => call('analytics.monthly', { month }),
    reality: (days) => call('analytics.reality', { days }),
  },
  data: {
    exportJson: () => call('data.exportJson'),
    exportCsv: () => call('data.exportCsv'),
    backup: () => call('data.backup'),
    restore: () => call('data.restore'),
    importJson: () => call('data.importJson'),
    reset: () => call('data.reset'),
  },
  notify: (title, body) => call('notify', { title, body }),
  openExternal: (url) => call('openExternal', { url }),
  app: {
    info: () => call('app.info'),
  },
};

contextBridge.exposeInMainWorld('lifeos', api);
