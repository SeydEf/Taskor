import {
  format as jalaliFormat,
  parse as jalaliParse,
  isValid as isJalaliValid,
  addDays as jalaliAddDays,
} from "date-fns-jalali";
import { faIR } from "date-fns-jalali/locale";
import { normalizePersianInput, toPersianDigits } from "./persian";

export const TEHRAN_TZ = "Asia/Tehran";

interface WallParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const tehranFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TEHRAN_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export function getTehranWallParts(date: Date): WallParts {
  const parts = tehranFormatter.formatToParts(date);
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Converts a Gregorian wall-clock time in Asia/Tehran to an exact UTC Date,
 * independent of the host process TZ environment variable.
 */
export function tehranWallToUtc(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0
): Date {
  const targetWallMs = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  let guess = targetWallMs - 210 * 60_000; // Asia/Tehran standard UTC+03:30
  const actual = getTehranWallParts(new Date(guess));
  const actualWallMs = Date.UTC(
    actual.year,
    actual.month - 1,
    actual.day,
    actual.hour,
    actual.minute,
    actual.second,
    ms
  );
  guess += targetWallMs - actualWallMs;
  return new Date(guess);
}

/**
 * Builds a local Date representing the Tehran calendar date for date-fns-jalali formatting.
 */
function toTehranLocalAnchor(date: Date): Date {
  const p = getTehranWallParts(date);
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second, 0);
}

export function formatJalaliDate(
  date: Date | string,
  pattern = "yyyy/MM/dd"
): string {
  return toPersianDigits(formatJalaliAscii(date, pattern));
}

export function formatJalaliAscii(
  date: Date | string,
  pattern = "yyyy/MM/dd"
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const anchor = toTehranLocalAnchor(d);
  return jalaliFormat(anchor, pattern, { locale: faIR });
}

export function formatJalaliDateTime(date: Date | string): string {
  return formatJalaliDate(date, "yyyy/MM/dd - HH:mm");
}

export function formatJalaliWeekday(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const anchor = toTehranLocalAnchor(d);
  return toPersianDigits(jalaliFormat(anchor, "EEEE d MMMM yyyy", { locale: faIR }));
}

export function formatTehranTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const p = getTehranWallParts(d);
  const hh = String(p.hour).padStart(2, "0");
  const mm = String(p.minute).padStart(2, "0");
  return toPersianDigits(`${hh}:${mm}`);
}

/**
 * Parses a Jalali date string like "1405/09/12" (with optional Persian digits)
 * and optional "HH:mm" time in Asia/Tehran into a UTC Date.
 */
export function parseJalaliToUtc(
  jalaliDateStr: string,
  timeStr = "00:00"
): Date | null {
  const cleanDate = normalizePersianInput(jalaliDateStr).replaceAll("-", "/");
  const cleanTime = normalizePersianInput(timeStr);

  const parsed = jalaliParse(cleanDate, "yyyy/MM/dd", new Date(2000, 0, 1));
  if (!isJalaliValid(parsed)) return null;

  const timeMatch = /^(\d{1,2}):(\d{2})$/.exec(cleanTime);
  if (!timeMatch) return null;

  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  return tehranWallToUtc(
    parsed.getFullYear(),
    parsed.getMonth() + 1,
    parsed.getDate(),
    hour,
    minute,
    0,
    0
  );
}

/**
 * Returns the exact UTC [start, end] range for the Tehran calendar day containing `date`.
 */
export function getTehranDayBounds(date: Date): { start: Date; end: Date } {
  const p = getTehranWallParts(date);
  const start = tehranWallToUtc(p.year, p.month, p.day, 0, 0, 0, 0);
  const end = tehranWallToUtc(p.year, p.month, p.day, 23, 59, 59, 999);
  return { start, end };
}

export function addTehranDays(date: Date, days: number): Date {
  const anchor = toTehranLocalAnchor(date);
  const next = jalaliAddDays(anchor, days);
  return tehranWallToUtc(
    next.getFullYear(),
    next.getMonth() + 1,
    next.getDate(),
    next.getHours(),
    next.getMinutes(),
    next.getSeconds(),
    0
  );
}

/**
 * Returns JS weekday (0=Sun..6=Sat) in Asia/Tehran for capacity calculations.
 */
export function getTehranWeekday(date: Date): number {
  const p = getTehranWallParts(date);
  return new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay();
}
