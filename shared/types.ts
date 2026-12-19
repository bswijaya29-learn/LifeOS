// Shared types used by the Electron main process and the React renderer.

export type Theme = 'dark' | 'light';
export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'completed';
export type Recurrence = 'none' | 'daily' | 'weekly' | 'monthly';
export type Classification = 'productive' | 'study' | 'break' | 'leisure' | 'personal';
export type FocusMode = 'pomodoro' | 'custom' | 'short_break' | 'long_break' | 'free';
export type ProjectStatus = 'planning' | 'active' | 'paused' | 'completed' | 'archived';
export type EventType = 'class' | 'study' | 'task' | 'break' | 'personal' | 'other';
export type MilestoneStatus = 'pending' | 'in_progress' | 'completed';
export type ReviewType = 'daily' | 'weekly';

export interface Category {
  id: number;
  name: string;
  color: string;
  position: number;
}

export interface Subtask {
  id: number;
  taskId: number;
  title: string;
  done: boolean;
  position: number;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  courseId: number | null;
  courseName: string | null;
  projectId: number | null;
  projectName: string | null;
  priority: Priority;
  status: TaskStatus;
  deadline: string | null;
  estimatedMinutes: number;
  actualMinutes: number;
  notes: string;
  recurrence: Recurrence;
  recurrenceSourceId: number | null;
  rescheduleCount: number;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  tags: string[];
  subtasks: Subtask[];
}

export interface TaskInput {
  title: string;
  description?: string;
  categoryId?: number | null;
  courseId?: number | null;
  projectId?: number | null;
  priority?: Priority;
  status?: TaskStatus;
  deadline?: string | null;
  estimatedMinutes?: number;
  actualMinutes?: number;
  notes?: string;
  recurrence?: Recurrence;
  tags?: string[];
  subtasks?: Array<{ title: string; done?: boolean }>;
}

export interface TaskFilters {
  view?: 'all' | 'today' | 'upcoming' | 'overdue' | 'completed' | 'kanban' | 'backlog';
  status?: TaskStatus;
  priority?: Priority;
  categoryId?: number;
  projectId?: number;
  courseId?: number;
  search?: string;
  includeArchived?: boolean;
  limit?: number;
}

export interface ActivityFilters {
  date?: string;
  from?: string;
  to?: string;
  classification?: Classification;
  categoryId?: number;
  taskId?: number;
  courseId?: number;
  skillId?: number;
  search?: string;
  limit?: number;
}

export interface TaskHistoryEntry {
  id: number;
  taskId: number;
  type: string;
  message: string;
  fromValue: string | null;
  toValue: string | null;
  createdAt: string;
}

export interface Activity {
  id: number;
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: string | null;
  classification: Classification;
  startAt: string;
  endAt: string | null;
  durationSeconds: number;
  description: string;
  taskId: number | null;
  taskTitle: string | null;
  courseId: number | null;
  courseName: string | null;
  skillId: number | null;
  skillName: string | null;
  source: 'manual' | 'timer' | 'focus' | 'import';
  createdAt: string;
}

export interface ActivityInput {
  name: string;
  categoryId?: number | null;
  classification?: Classification;
  startAt: string;
  endAt?: string | null;
  durationMinutes?: number;
  description?: string;
  taskId?: number | null;
  courseId?: number | null;
  skillId?: number | null;
  source?: Activity['source'];
}

export interface ActiveTimer {
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  classification: Classification;
  taskId: number | null;
  taskTitle: string | null;
  description: string;
  startedAt: string;
}

export interface FocusSession {
  id: number;
  taskId: number | null;
  taskTitle: string | null;
  mode: FocusMode;
  plannedSeconds: number;
  actualSeconds: number;
  completed: boolean;
  notes: string;
  startedAt: string;
  endedAt: string;
  activityId: number | null;
}

export interface ActiveFocus {
  mode: FocusMode;
  taskId: number | null;
  taskTitle: string | null;
  plannedSeconds: number;
  notes: string;
  startedAt: string;
}

export interface FocusTotals {
  sessions: number;
  completedSessions: number;
  actualSeconds: number;
  todaySeconds: number;
  weekSeconds: number;
}

export interface Habit {
  id: number;
  name: string;
  description: string;
  emoji: string;
  targetPerWeek: number;
  archived: boolean;
  position: number;
  createdAt: string;
  completedDates: string[];
  weekCount: number;
  streak: number;
  consistency7: number;
  consistency30: number;
  consistency90: number;
}

export interface HabitInput {
  name: string;
  description?: string;
  emoji?: string;
  targetPerWeek?: number;
}

export interface ScheduleSlot {
  day: number; // 1 = Monday ... 7 = Sunday
  start: string; // HH:mm
  end: string; // HH:mm
  room?: string;
}

export interface Course {
  id: number;
  name: string;
  code: string;
  lecturer: string;
  semester: string;
  color: string;
  schedule: ScheduleSlot[];
  notes: string;
  createdAt: string;
  studyMinutes: number;
  materialCount: number;
  taskCount: number;
  openTaskCount: number;
}

export interface CourseMaterial {
  id: number;
  courseId: number;
  title: string;
  studiedOn: string;
  understanding: number;
  studyMinutes: number;
  notes: string;
  createdAt: string;
}

export interface SkillResource {
  id: number;
  skillId: number;
  title: string;
  url: string;
  kind: string;
}

export interface SkillTask {
  id: number;
  skillId: number;
  title: string;
  done: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface Skill {
  id: number;
  roadmap: string;
  name: string;
  currentLevel: number;
  targetLevel: number;
  progressPercent: number;
  studyHours: number;
  notes: string;
  position: number;
  createdAt: string;
  resources: SkillResource[];
  tasks: SkillTask[];
  loggedMinutes: number;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  category: string;
  startDate: string | null;
  targetDate: string | null;
  status: ProjectStatus;
  techStack: string;
  notes: string;
  createdAt: string;
  milestones: Milestone[];
  taskCount: number;
  doneTaskCount: number;
  progress: number;
}

export interface Milestone {
  id: number;
  projectId: number;
  title: string;
  dueDate: string | null;
  status: MilestoneStatus;
  position: number;
}

export interface LifeEvent {
  id: number;
  title: string;
  description: string;
  type: EventType;
  startAt: string;
  endAt: string;
  allDay: boolean;
  recurrence: Recurrence;
  recurrenceEnd: string | null;
  courseId: number | null;
  taskId: number | null;
  color: string;
  location: string;
  createdAt: string;
  virtual?: boolean;
  source?: 'event' | 'course';
}

export interface Review {
  id: number;
  type: ReviewType;
  periodStart: string;
  periodEnd: string;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  profileName: string;
  theme: Theme;
  dailyStudyTargetMinutes: number;
  dailyTasksTarget: number;
  habitTargetPct: number;
  dayCapacityMinutes: number;
  restartAfterDays: number;
  weekStartsOn: number;
  notifications: boolean;
  focusPomodoroMinutes: number;
  focusShortBreakMinutes: number;
  focusLongBreakMinutes: number;
}

export interface DailyTarget {
  date: string;
  studyMinutes: number | null;
  tasksTarget: number | null;
  habitTargetPct: number | null;
  note: string;
}

export interface TimelineItem {
  id: string;
  title: string;
  kind: 'event' | 'class' | 'activity' | 'task';
  startAt: string;
  endAt: string | null;
  color: string;
  status: 'planned' | 'ongoing' | 'done' | 'overdue';
  classification: Classification | null;
  meta: string;
}

export interface Insight {
  id: string;
  tone: 'positive' | 'neutral' | 'warning';
  title: string;
  detail: string;
  action?: string;
}

export interface DashboardData {
  date: string;
  now: string;
  greeting: string;
  tasks: {
    total: number;
    completed: number;
    remaining: number;
    overdue: number;
    inProgress: number;
    today: number;
  };
  plannedMinutes: number;
  productiveMinutes: number;
  studyMinutes: number;
  breakMinutes: number;
  leisureMinutes: number;
  personalMinutes: number;
  totalTrackedMinutes: number;
  habit: { total: number; done: number; rate: number };
  targets: { studyMinutes: number; tasks: number; habitPct: number };
  progress: number;
  activeTimer: ActiveTimer | null;
  activeFocus: ActiveFocus | null;
  timeline: TimelineItem[];
  insights: Insight[];
  topActivity: { name: string; minutes: number } | null;
  nextTask: Task | null;
  reviewDone: boolean;
  restart: {
    active: boolean;
    daysInactive: number;
    suggestion: { kind: 'task' | 'habit' | 'study'; label: string; detail: string } | null;
  };
  overplanning: { over: boolean; plannedMinutes: number; capacityMinutes: number } | null;
  comparison: { yesterdayProductiveMinutes: number; deltaMinutes: number };
  consistency: { activeDays: number; window: number };
}

export interface DaySeries {
  date: string;
  productiveMinutes: number;
  studyMinutes: number;
  breakMinutes: number;
  leisureMinutes: number;
  personalMinutes: number;
  completedTasks: number;
  habitRate: number;
  plannedMinutes: number;
  focusMinutes: number;
}

export interface RangeAnalytics {
  from: string;
  to: string;
  days: DaySeries[];
  totals: {
    productiveMinutes: number;
    studyMinutes: number;
    breakMinutes: number;
    leisureMinutes: number;
    personalMinutes: number;
    trackedMinutes: number;
    focusMinutes: number;
    completedTasks: number;
    createdTasks: number;
    avgProductiveMinutes: number;
    avgTasksPerDay: number;
  };
  topActivities: Array<{ name: string; minutes: number; sessions: number }>;
  bestDay: { date: string; productiveMinutes: number } | null;
  habitConsistency: { rate: number; completed: number; possible: number };
  plannedVsActual: { plannedMinutes: number; actualMinutes: number; ratio: number };
  timeDistribution: Array<{ classification: Classification; minutes: number }>;
  previous: {
    productiveMinutes: number;
    completedTasks: number;
    studyMinutes: number;
  };
}

export interface MonthlyAnalytics {
  month: string;
  range: RangeAnalytics;
  learning: { studyHours: number; materialsStudied: number; avgUnderstanding: number };
  projects: { active: number; completed: number; avgProgress: number };
  taskStatus: Array<{ status: TaskStatus; count: number }>;
}

export interface BackupResult {
  ok: boolean;
  path?: string;
  message: string;
}

export interface ExportResult {
  ok: boolean;
  path?: string;
  files?: string[];
  rows?: number;
  message: string;
}

export interface ImportResult {
  ok: boolean;
  message: string;
  imported?: Record<string, number>;
}

export interface BootstrapData {
  categories: Category[];
  courses: Array<{ id: number; name: string; color: string }>;
  projects: Array<{ id: number; name: string }>;
  skills: Array<{ id: number; name: string; roadmap: string }>;
  tasks: Array<{ id: number; title: string }>;
  tags: string[];
  settings: AppSettings;
  schemaVersion: number;
}

export interface ApiError {
  message: string;
}
