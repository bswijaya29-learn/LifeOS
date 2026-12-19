// Local-time date helpers. LifeOS stores wall-clock timestamps in the format
// YYYY-MM-DDTHH:mm:ss (no timezone), because the app is single-user and local.

export const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
export const DAY_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
export const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const pad = (n: number) => String(n).padStart(2, '0');

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayStr(offset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return toDateStr(d);
}

export function toLocalIso(d: Date): string {
  return `${toDateStr(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function nowIso(): string {
  return toLocalIso(new Date());
}

export function parseLocal(s: string): Date {
  const [datePart = '', timePart = '00:00:00'] = s.split('T');
  const [y, m, d] = datePart.split('-').map(Number);
  const [hh, mm, ss] = timePart.split(':').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1, hh ?? 0, mm ?? 0, ss ?? 0, 0);
}

export function dateOnly(s: string): string {
  return s.slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = parseLocal(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

export function addMonths(dateStr: string, months: number): string {
  const d = parseLocal(`${dateStr}T00:00:00`);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toDateStr(d);
}

export function diffDays(a: string, b: string): number {
  const da = parseLocal(`${dateOnly(a)}T00:00:00`).getTime();
  const db = parseLocal(`${dateOnly(b)}T00:00:00`).getTime();
  return Math.round((db - da) / 86400000);
}

/** 1 = Monday ... 7 = Sunday */
export function isoWeekday(dateStr: string): number {
  const day = parseLocal(`${dateOnly(dateStr)}T00:00:00`).getDay();
  return day === 0 ? 7 : day;
}

export function startOfWeek(dateStr: string, weekStartsOn = 1): string {
  const current = isoWeekday(dateStr);
  const delta = (current - (weekStartsOn === 0 ? 7 : weekStartsOn) + 7) % 7;
  return addDays(dateOnly(dateStr), -delta);
}

export function monthStart(dateStr: string): string {
  return `${dateStr.slice(0, 7)}-01`;
}

export function monthEnd(dateStr: string): string {
  const d = parseLocal(`${dateStr.slice(0, 7)}-01T00:00:00`);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return `${dateStr.slice(0, 7)}-${pad(last)}`;
}

export function minutesBetween(startAt: string, endAt: string): number {
  const diff = (parseLocal(endAt).getTime() - parseLocal(startAt).getTime()) / 60000;
  return Number.isFinite(diff) ? Math.max(0, Math.round(diff)) : 0;
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function hhmmToMinutes(t: string): number {
  const [h = '0', m = '0'] = t.split(':');
  return Number(h) * 60 + Number(m);
}

export function minutesToHhmm(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

export function isTimeString(v: unknown): v is string {
  return typeof v === 'string' && /^\d{2}:\d{2}$/.test(v) && hhmmToMinutes(v) <= 1440;
}

export function isoDateTimeValid(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(v)) return false;
  return !Number.isNaN(parseLocal(v.replace(' ', 'T')).getTime());
}

export function dateValid(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  return !Number.isNaN(parseLocal(`${v}T00:00:00`).getTime());
}

export function monthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function daysInMonth(month: string): string[] {
  const start = `${month}-01`;
  const end = monthEnd(start);
  const out: string[] = [];
  let cur = start;
  while (cur <= end) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
}

export function rnd(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h % 1000) / 1000;
}
