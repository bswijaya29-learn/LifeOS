import type {
  ActiveFocus,
  ActiveTimer,
  Activity,
  ActivityFilters,
  ActivityInput,
  AppSettings,
  BackupResult,
  BootstrapData,
  Category,
  Classification,
  Course,
  CourseMaterial,
  DailyTarget,
  DashboardData,
  ExportResult,
  FocusSession,
  FocusTotals,
  Habit,
  HabitInput,
  ImportResult,
  LifeEvent,
  Milestone,
  MonthlyAnalytics,
  Priority,
  Project,
  RangeAnalytics,
  Review,
  ReviewType,
  Skill,
  SkillResource,
  SkillTask,
  Subtask,
  Task,
  TaskFilters,
  TaskHistoryEntry,
  TaskInput,
} from './types';

export interface FocusFinishResult {
  session: FocusSession;
  activityId: number | null;
  taskId: number | null;
}

export interface AppInfo {
  version: string;
  electron: string;
  platform: string;
  dbPath: string;
  schemaVersion: number;
  userData: string;
}

export interface LifeOsApi {
  meta: {
    get(): Promise<BootstrapData>;
  };
  settings: {
    get(): Promise<AppSettings>;
    update(patch: Partial<AppSettings>): Promise<AppSettings>;
  };
  dashboard: {
    get(): Promise<DashboardData>;
  };
  tasks: {
    list(filters?: TaskFilters): Promise<Task[]>;
    get(id: number): Promise<Task>;
    create(input: TaskInput): Promise<Task>;
    update(id: number, patch: Partial<TaskInput> & { archived?: boolean }): Promise<Task>;
    complete(id: number, actualMinutes?: number): Promise<Task>;
    delete(id: number): Promise<{ ok: true }>;
    archive(id: number, archived: boolean): Promise<Task>;
    reschedule(id: number, deadline: string, note?: string): Promise<Task>;
    history(id: number): Promise<TaskHistoryEntry[]>;
    addSubtask(taskId: number, title: string): Promise<Subtask>;
    toggleSubtask(id: number, done?: boolean): Promise<Subtask>;
    deleteSubtask(id: number): Promise<{ ok: true }>;
    tags(): Promise<Array<{ name: string; count: number }>>;
  };
  activities: {
    list(filters?: ActivityFilters): Promise<Activity[]>;
    create(input: ActivityInput): Promise<Activity>;
    update(id: number, patch: Partial<ActivityInput>): Promise<Activity>;
    delete(id: number): Promise<{ ok: true }>;
    active(): Promise<ActiveTimer | null>;
    start(input: {
      name: string;
      categoryId?: number | null;
      classification?: Classification;
      taskId?: number | null;
      description?: string;
    }): Promise<ActiveTimer>;
    stop(payload?: {
      endAt?: string;
      name?: string;
      classification?: Classification;
    }): Promise<Activity>;
    cancel(): Promise<{ ok: true }>;
    facets(): Promise<{
      categories: Array<{ id: number; name: string; color: string }>;
      tasks: Array<{ id: number; title: string }>;
    }>;
    recent(): Promise<string[]>;
  };
  focus: {
    active(): Promise<ActiveFocus | null>;
    start(input: {
      mode: 'pomodoro' | 'custom' | 'short_break' | 'long_break' | 'free';
      taskId?: number | null;
      plannedMinutes?: number;
      notes?: string;
    }): Promise<ActiveFocus>;
    finish(payload?: {
      completed?: boolean;
      notes?: string;
      actualSeconds?: number;
      endAt?: string;
      addActualToTask?: boolean;
    }): Promise<FocusFinishResult>;
    cancel(): Promise<{ ok: true }>;
    history(filters?: { from?: string; to?: string; limit?: number; taskId?: number }): Promise<FocusSession[]>;
    totals(): Promise<FocusTotals>;
    delete(id: number): Promise<{ ok: true }>;
  };
  habits: {
    list(includeArchived?: boolean): Promise<Habit[]>;
    create(input: HabitInput): Promise<Habit>;
    update(id: number, patch: Partial<HabitInput> & { archived?: boolean }): Promise<Habit>;
    delete(id: number): Promise<{ ok: true }>;
    toggle(id: number, date?: string): Promise<Habit>;
    setLog(id: number, date: string, completed: boolean, note?: string): Promise<Habit>;
    logs(
      from: string,
      to: string,
      habitId?: number,
    ): Promise<Array<{ habitId: number; date: string; completed: boolean; note: string }>>;
  };
  courses: {
    list(): Promise<Course[]>;
    create(input: Partial<Course>): Promise<Course>;
    update(id: number, patch: Partial<Course>): Promise<Course>;
    delete(id: number): Promise<{ ok: true }>;
  };
  materials: {
    list(courseId?: number): Promise<CourseMaterial[]>;
    create(input: Partial<CourseMaterial>): Promise<CourseMaterial>;
    update(id: number, patch: Partial<CourseMaterial>): Promise<CourseMaterial>;
    delete(id: number): Promise<{ ok: true }>;
  };
  skills: {
    list(): Promise<Skill[]>;
    create(input: Partial<Skill>): Promise<Skill>;
    update(id: number, patch: Partial<Skill>): Promise<Skill>;
    delete(id: number): Promise<{ ok: true }>;
    addResource(input: { skillId: number; title: string; url?: string; kind?: string }): Promise<SkillResource>;
    deleteResource(id: number): Promise<{ ok: true }>;
    addTask(input: { skillId: number; title: string }): Promise<SkillTask>;
    toggleTask(id: number, done?: boolean): Promise<SkillTask>;
    deleteTask(id: number): Promise<{ ok: true }>;
  };
  projects: {
    list(): Promise<Project[]>;
    create(input: Partial<Project>): Promise<Project>;
    update(id: number, patch: Partial<Project>): Promise<Project>;
    delete(id: number): Promise<{ ok: true }>;
    addMilestone(input: Partial<Milestone>): Promise<Milestone>;
    updateMilestone(id: number, patch: Partial<Milestone>): Promise<Milestone>;
    deleteMilestone(id: number): Promise<{ ok: true }>;
  };
  events: {
    list(from: string, to: string, includeCourses?: boolean): Promise<LifeEvent[]>;
    create(input: Partial<LifeEvent>): Promise<LifeEvent>;
    update(id: number, patch: Partial<LifeEvent>): Promise<LifeEvent>;
    delete(id: number): Promise<{ ok: true }>;
  };
  reviews: {
    get(type: ReviewType, periodStart?: string): Promise<Review | null>;
    save(type: ReviewType, periodStart: string, payload: Record<string, unknown>): Promise<Review>;
    list(type: ReviewType, limit?: number): Promise<Review[]>;
  };
  targets: {
    get(date: string): Promise<DailyTarget | null>;
    set(input: Partial<DailyTarget>): Promise<DailyTarget>;
  };
  analytics: {
    range(from: string, to: string): Promise<RangeAnalytics>;
    monthly(month: string): Promise<MonthlyAnalytics>;
    reality(days?: number): Promise<{
      samples: number;
      avgEstimate: number;
      avgActual: number;
      ratio: number;
    }>;
  };
  data: {
    exportJson(): Promise<ExportResult>;
    exportCsv(): Promise<ExportResult>;
    backup(): Promise<BackupResult>;
    restore(): Promise<BackupResult>;
    importJson(): Promise<ImportResult>;
    reset(): Promise<{ ok: boolean; message: string }>;
  };
  notify(title: string, body: string): Promise<{ ok: boolean }>;
  openExternal(url: string): Promise<{ ok: boolean }>;
  app: {
    info(): Promise<AppInfo>;
  };
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

export const STATUS_LABELS: Record<string, string> = {
  backlog: 'Backlog',
  todo: 'Todo',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export const CLASSIFICATION_LABELS: Record<Classification, string> = {
  productive: 'Produktif',
  study: 'Belajar',
  break: 'Istirahat',
  leisure: 'Leisure',
  personal: 'Pribadi',
};

export const FOCUS_MODE_LABELS: Record<string, string> = {
  pomodoro: 'Pomodoro',
  custom: 'Custom',
  short_break: 'Short break',
  long_break: 'Long break',
  free: 'Bebas',
};

export const PROJECT_STATUS_LABELS: Record<string, string> = {
  planning: 'Planning',
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  archived: 'Archived',
};

export const DAY_LABELS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export type { Category };
