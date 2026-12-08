export interface Ymd {
  years: number;
  months: number;
  days: number;
}

function toUtcMs(y: number, m: number, d: number): number {
  return Date.UTC(y, m, d);
}

function utcParts(date: Date): { y: number; m: number; d: number } {
  return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate() };
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
}

function addMonthsClamped(date: Date, n: number): Date {
  const { y, m, d } = utcParts(date);
  const total = m + n;
  const ny = y + Math.floor(total / 12);
  const nm = ((total % 12) + 12) % 12;
  const nd = Math.min(d, daysInMonth(ny, nm));
  return new Date(Date.UTC(ny, nm, nd));
}

export function diffYmd(a: Date, b: Date): Ymd {
  let start = a;
  let end = b;
  if (end.getTime() < start.getTime()) {
    start = b;
    end = a;
  }
  const sp = utcParts(start);
  let years = end.getUTCFullYear() - sp.y;
  let cursor = addMonthsClamped(start, years * 12);
  if (cursor.getTime() > end.getTime()) {
    years -= 1;
    cursor = addMonthsClamped(start, years * 12);
  }
  let months = 0;
  while (addMonthsClamped(cursor, months + 1).getTime() <= end.getTime()) {
    months += 1;
  }
  cursor = addMonthsClamped(cursor, months);
  const days = Math.round((end.getTime() - cursor.getTime()) / 86400000);
  return { years, months, days };
}

export interface AgeResult extends Ymd {
  totalDays: number;
  totalWeeks: number;
  totalHours: number;
  totalMinutes: number;
  totalMonths: number;
  nextBirthday: Date;
  daysToNextBirthday: number;
  turningAge: number;
}

export function ageOn(birth: Date, on: Date): AgeResult {
  const ymd = diffYmd(birth, on);
  const totalDays = Math.floor((on.getTime() - birth.getTime()) / 86400000);
  const bp = utcParts(birth);
  let next = nextBirthday(birth, on);
  const daysToNextBirthday = Math.round((next.getTime() - Date.UTC(on.getUTCFullYear(), on.getUTCMonth(), on.getUTCDate())) / 86400000);
  return {
    ...ymd,
    totalDays,
    totalWeeks: Math.floor(totalDays / 7),
    totalHours: totalDays * 24,
    totalMinutes: totalDays * 24 * 60,
    totalMonths: ymd.years * 12 + ymd.months,
    nextBirthday: next,
    daysToNextBirthday,
    turningAge: next.getUTCFullYear() - bp.y,
  };
}

function clampBirthYear(birth: Date, year: number): Date {
  const bp = utcParts(birth);
  const day = Math.min(bp.d, daysInMonth(year, bp.m));
  return new Date(Date.UTC(year, bp.m, day));
}

export function nextBirthday(birth: Date, on: Date): Date {
  const op = utcParts(on);
  let candidate = clampBirthYear(birth, op.y);
  if (candidate.getTime() < toUtcMs(op.y, op.m, op.d)) {
    candidate = clampBirthYear(birth, op.y + 1);
  }
  return candidate;
}

const NATIONAL_FIXED: Array<[number, number]> = [
  [0, 1],
  [0, 6],
  [4, 1],
  [7, 15],
  [9, 12],
  [10, 1],
  [11, 6],
  [11, 8],
  [11, 25],
];

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

export interface Holiday {
  date: Date;
  name: string;
}

export function spanishHolidays(year: number): Holiday[] {
  const list: Holiday[] = NATIONAL_FIXED.map(([m, d]) => ({
    date: new Date(Date.UTC(year, m, d)),
    name: "",
  }));
  const easter = easterSunday(year);
  list.push({ date: new Date(easter.getTime() - 2 * 86400000), name: "" });
  list.sort((x, y) => x.date.getTime() - y.date.getTime());
  return list;
}

export function holidaySet(years: number[]): Set<string> {
  const set = new Set<string>();
  for (const year of years) {
    for (const h of spanishHolidays(year)) {
      const p = utcParts(h.date);
      set.add(`${p.y}-${p.m}-${p.d}`);
    }
  }
  return set;
}

export function holidaysBetween(from: Date, to: Date): Set<string> {
  const first = Math.min(from.getUTCFullYear(), to.getUTCFullYear());
  const last = Math.max(from.getUTCFullYear(), to.getUTCFullYear());
  const years: number[] = [];
  for (let y = first; y <= last; y += 1) years.push(y);
  return holidaySet(years);
}

function key(date: Date): string {
  const p = utcParts(date);
  return `${p.y}-${p.m}-${p.d}`;
}

function isWeekend(date: Date): boolean {
  const day = date.getUTCDay();
  return day === 0 || day === 6;
}

export function isBusinessDay(date: Date, holidays: Set<string>): boolean {
  return !isWeekend(date) && !holidays.has(key(date));
}

export function businessDaysBetween(from: Date, to: Date, holidays: Set<string>): number {
  let start = from;
  let end = to;
  if (end.getTime() < start.getTime()) {
    const t = start;
    start = end;
    end = t;
  }
  let count = 0;
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const limit = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  while (cursor.getTime() < limit) {
    if (isBusinessDay(cursor, holidays)) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

export function totalCalendarDays(from: Date, to: Date): number {
  const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round(Math.abs(b - a) / 86400000);
}

export function addBusinessDays(from: Date, n: number): Date {
  const cursor = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const step = n >= 0 ? 1 : -1;
  const holidays = new Set<string>();
  let loadedYear: number | null = null;
  let remaining = Math.abs(n);
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + step);
    const year = cursor.getUTCFullYear();
    if (year !== loadedYear) {
      loadedYear = year;
      for (const k of holidaySet([year])) holidays.add(k);
    }
    if (isBusinessDay(cursor, holidays)) remaining -= 1;
  }
  return cursor;
}

export function localToday(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function toInputValue(date: Date): string {
  const p = utcParts(date);
  const mm = String(p.m + 1).padStart(2, "0");
  const dd = String(p.d).padStart(2, "0");
  return `${p.y}-${mm}-${dd}`;
}

export function fromInputValue(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo || date.getUTCDate() !== d) return null;
  return date;
}

export function birthAfterOn(birth: Date | null, on: Date | null): boolean {
  return birth !== null && on !== null && birth.getTime() > on.getTime();
}
