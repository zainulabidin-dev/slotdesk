export function money(amount) {
  return `$${Number(amount || 0).toFixed(2).replace(/\.00$/, "")}`;
}

export function durationLabel(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} hr ${rest} min` : `${hours} hr`;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseDateString(dateString) {
  const [year, month, day] = dateString.split("-").map(Number);
  return { year, month, day, dayOfWeek: new Date(Date.UTC(year, month - 1, day)).getUTCDay() };
}

export function prettyDate(dateString) {
  const { month, day, dayOfWeek } = parseDateString(dateString);
  return `${DAY_NAMES[dayOfWeek]} ${day} ${MONTHS[month - 1]}`;
}

export function dayShort(dayOfWeek) {
  return DAY_SHORT[dayOfWeek];
}

export function initials(name) {
  return name
    .replace(/\(sample\)/i, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}
