// Wall-clock time helpers. Bookings are stored as a local date string
// (YYYY-MM-DD) plus start/end minutes from midnight, which keeps the diary
// free of timezone conversion bugs: 10:00 means 10:00 at the business.
import { ValidationError } from "./errors.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseDate(value, field = "date") {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) {
    throw new ValidationError(`${field} must be a date in YYYY-MM-DD format.`);
  }
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) {
    throw new ValidationError(`${field} is not a real calendar date.`);
  }
  return { date: value, year, month, day, dayOfWeek: utc.getUTCDay() };
}

export function parseTime(value, field = "time") {
  const match = typeof value === "string" ? TIME_PATTERN.exec(value.trim()) : null;
  if (!match) throw new ValidationError(`${field} must be a time in HH:MM (24-hour) format.`);
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatMinutes(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function todayString(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateString, days) {
  const { year, month, day } = parseDate(dateString);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function dayOfWeek(dateString) {
  return parseDate(dateString).dayOfWeek;
}

/** Monday of the week containing dateString (weeks run Monday–Sunday). */
export function weekStart(dateString) {
  const dow = dayOfWeek(dateString); // 0 Sun … 6 Sat
  const sinceMonday = (dow + 6) % 7;
  return addDays(dateString, -sinceMonday);
}
