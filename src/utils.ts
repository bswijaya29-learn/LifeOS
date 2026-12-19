import {
  DAY_NAMES,
  DAY_SHORT,
  MONTH_NAMES,
  addDays,
  dateOnly,
  diffDays,
  parseLocal,
  todayStr,
} from '../shared/dates';

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function fmtMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} m`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest === 0 ? `${h} j` : `${h} j ${rest} m`;
}

export function fmtHours(minutes: number): string {
  return `${(Math.max(0, minutes) / 60).toFixed(1)} j`;
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
}

export function fmtClockShort(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

export function fmtDateLong(dateStr: string): string {
  if (!dateStr) return '—';
  const date = parseLocal(`${dateOnly(dateStr)}T00:00:00`);
  const day = DAY_NAMES[(date.getDay() + 6) % 7];
  return `${day}, ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export function fmtDateShort(dateStr: string): string {
  if (!dateStr) return '—';
  const date = parseLocal(`${dateOnly(dateStr)}T00:00:00`);
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
}

export function fmtDayMonth(dateStr: string): string {
  if (!dateStr) return '—';
  const date = parseLocal(`${dateOnly(dateStr)}T00:00:00`);
  return `${date.getDate()} ${MONTH_NAMES[date.getMonth()].slice(0, 3)}`;
}

export function fmtWeekday(dateStr: string): string {
  return DAY_SHORT[(parseLocal(`${dateOnly(dateStr)}T00:00:00`).getDay() + 6) % 7] ?? '';
}

export function fmtTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return iso.slice(11, 16);
}

export function fmtDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  return `${fmtDayMonth(iso)} · ${fmtTime(iso)}`;
}

export function relativeDay(dateStr: string): string {
  if (!dateStr) return '—';
  const today = todayStr();
  const day = dateOnly(dateStr);
  const delta = diffDays(today, day);
  if (delta === 0) return 'Hari ini';
  if (delta === 1) return 'Besok';
  if (delta === 2) return 'Lusa';
  if (delta === -1) return 'Kemarin';
  if (delta < -1) return `${Math.abs(delta)} hari lalu`;
  if (delta <= 7) return `${delta} hari lagi`;
  return fmtDateShort(day);
}

export function inputDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  if (iso.length >= 16) return iso.slice(0, 16);
  return `${iso}T09:00`;
}

export function inputDate(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 10);
}

export function fromInputDateTime(value: string): string | null {
  if (!value) return null;
  return value.length === 16 ? `${value}:00` : value;
}

export function secondsSince(iso: string): number {
  const start = parseLocal(iso).getTime();
  return Math.max(0, Math.floor((Date.now() - start) / 1000));
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'L';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
}

export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${MONTH_NAMES[(m ?? 1) - 1]} ${y}`;
}

export function monthKeyOf(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function addMonthKey(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const date = new Date(y!, (m ?? 1) - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function calendarCells(month: string): Array<{ date: string; inMonth: boolean }> {
  const first = `${month}-01`;
  const start = parseLocal(`${first}T00:00:00`);
  const weekday = (start.getDay() + 6) % 7;
  const gridStart = addDays(first, -weekday);
  const cells: Array<{ date: string; inMonth: boolean }> = [];
  for (let i = 0; i < 42; i += 1) {
    const date = addDays(gridStart, i);
    cells.push({ date, inMonth: date.slice(0, 7) === month });
  }
  return cells;
}

export function timeAgo(iso: string): string {
  const delta = Math.floor((Date.now() - parseLocal(iso).getTime()) / 1000);
  if (delta < 60) return 'baru saja';
  if (delta < 3600) return `${Math.floor(delta / 60)} menit lalu`;
  if (delta < 86400) return `${Math.floor(delta / 3600)} jam lalu`;
  if (delta < 86400 * 30) return `${Math.floor(delta / 86400)} hari lalu`;
  return fmtDateShort(iso);
}

export function pct(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function safeParseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

export function errorText(error: unknown): string {
  if (error instanceof Error) {
    return error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  }
  return String(error);
}
