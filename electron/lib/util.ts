import type { DatabaseSync } from 'node:sqlite';
import type { AppSettings, Theme } from '../../shared/types';
import { clampNumber, nowIso } from '../../shared/dates';

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export function fail(message: string): never {
  throw new Error(message);
}

export function requireString(
  value: unknown,
  field: string,
  opts: { min?: number; max?: number } = {},
): string {
  const min = opts.min ?? 1;
  const max = opts.max ?? 5000;
  if (typeof value !== 'string') fail(`${field} wajib diisi.`);
  const trimmed = value.trim();
  if (trimmed.length < min) fail(`${field} wajib diisi.`);
  if (trimmed.length > max) fail(`${field} terlalu panjang (maksimal ${max} karakter).`);
  return trimmed;
}

export function optionalString(value: unknown, field: string, max = 5000): string {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') fail(`${field} tidak valid.`);
  if (value.length > max) fail(`${field} terlalu panjang (maksimal ${max} karakter).`);
  return value.trim();
}

export function optionalId(value: unknown, field: string): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) fail(`${field} tidak valid.`);
  return n;
}

export function requireId(value: unknown, field = 'ID'): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) fail(`${field} tidak valid.`);
  return n;
}

export function asEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  field: string,
  fallback?: T,
): T {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback;
    fail(`${field} wajib diisi.`);
  }
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    fail(`${field} harus salah satu dari: ${allowed.join(', ')}.`);
  }
  return value as T;
}

export function asInt(
  value: unknown,
  field: string,
  opts: { min?: number; max?: number; fallback?: number } = {},
): number {
  const fallback = opts.fallback ?? 0;
  return clampNumber(value, opts.min ?? 0, opts.max ?? 1_000_000, fallback);
}

export function asBool(value: unknown, fallback = false): boolean {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  return value === 1 || value === '1' || value === 'true';
}

export function plain<T>(row: unknown): T {
  return { ...(row as object) } as T;
}

export function plainList<T>(rows: unknown[]): T[] {
  return rows.map((row) => plain<T>(row));
}

export function placeholders(count: number): string {
  return Array.from({ length: count }, () => '?').join(',');
}

export function getSettings(db: DatabaseSync): AppSettings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const num = (key: string, fallback: number, min: number, max: number) =>
    clampNumber(map.get(key), min, max, fallback);
  const theme: Theme = map.get('theme') === 'light' ? 'light' : 'dark';

  return {
    profileName: map.get('profileName')?.trim() || 'Jay',
    theme,
    dailyStudyTargetMinutes: num('dailyStudyTargetMinutes', 120, 5, 1440),
    dailyTasksTarget: num('dailyTasksTarget', 3, 1, 50),
    habitTargetPct: num('habitTargetPct', 70, 1, 100),
    dayCapacityMinutes: num('dayCapacityMinutes', 480, 30, 1440),
    restartAfterDays: num('restartAfterDays', 3, 1, 30),
    weekStartsOn: num('weekStartsOn', 1, 0, 1),
    notifications: map.get('notifications') !== 'false',
    focusPomodoroMinutes: num('focusPomodoroMinutes', 25, 1, 180),
    focusShortBreakMinutes: num('focusShortBreakMinutes', 5, 1, 60),
    focusLongBreakMinutes: num('focusLongBreakMinutes', 15, 1, 120),
  };
}

export function setSetting(db: DatabaseSync, key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export function updateSettings(db: DatabaseSync, patch: unknown): AppSettings {
  if (!patch || typeof patch !== 'object') fail('Pengaturan tidak valid.');
  const input = patch as Record<string, unknown>;
  const current = getSettings(db);

  const next: AppSettings = { ...current };

  if ('profileName' in input) {
    next.profileName = requireString(input.profileName, 'Nama', { max: 60 });
  }
  if ('theme' in input) next.theme = asEnum(input.theme, ['dark', 'light'] as const, 'Tema', 'dark');
  const numbers: Array<[keyof AppSettings, string, number, number]> = [
    ['dailyStudyTargetMinutes', 'Target belajar harian', 5, 1440],
    ['dailyTasksTarget', 'Target tugas harian', 1, 50],
    ['habitTargetPct', 'Target habit', 1, 100],
    ['dayCapacityMinutes', 'Kapasitas waktu harian', 30, 1440],
    ['restartAfterDays', 'Batas hari restart', 1, 30],
    ['weekStartsOn', 'Awal minggu', 0, 1],
    ['focusPomodoroMinutes', 'Durasi pomodoro', 1, 180],
    ['focusShortBreakMinutes', 'Durasi istirahat pendek', 1, 60],
    ['focusLongBreakMinutes', 'Durasi istirahat panjang', 1, 120],
  ];
  for (const [key, label, min, max] of numbers) {
    if (key in input) {
      (next[key] as number) = clampNumber(input[key], min, max, current[key] as number);
    }
  }
  if ('notifications' in input) next.notifications = asBool(input.notifications, true);

  const write = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  );
  for (const [key, value] of Object.entries(next)) {
    write.run(key, typeof value === 'boolean' ? String(value) : String(value));
  }
  return next;
}

export function addTaskHistory(
  db: DatabaseSync,
  taskId: number,
  type: string,
  message: string,
  fromValue: string | null = null,
  toValue: string | null = null,
): void {
  db.prepare(
    'INSERT INTO task_history (task_id, type, message, from_value, to_value, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(taskId, type, message, fromValue, toValue, nowIso());
}

export function settingValue(db: DatabaseSync, key: string): string | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}
