import { parseDateString } from "./format.js";

export function todayString(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(dateString, days) {
  const { year, month, day } = parseDateString(dateString);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  const y = utc.getUTCFullYear();
  const m = String(utc.getUTCMonth() + 1).padStart(2, "0");
  const d = String(utc.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The next `count` calendar days starting today, for the date strip. */
export function nextDays(count) {
  const today = todayString();
  return Array.from({ length: count }, (_, i) => {
    const date = addDays(today, i);
    return { date, ...parseDateString(date), isToday: i === 0 };
  });
}
