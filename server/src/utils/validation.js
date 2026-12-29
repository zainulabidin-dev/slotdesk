import { ValidationError } from "./errors.js";
import { parseDate, parseTime } from "./time.js";

export const BOOKING_STATUSES = ["pending", "confirmed", "completed", "cancelled", "no-show"];

// Which status changes the diary allows. Completed, cancelled and no-show
// are final: history is never rewritten, a new booking is made instead.
export const STATUS_TRANSITIONS = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["completed", "cancelled", "no-show"],
  completed: [],
  cancelled: [],
  "no-show": [],
};

// Statuses that still hold the slot against other bookings.
export const ACTIVE_STATUSES = ["pending", "confirmed"];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[+()\-.\s\d]{7,20}$/;

function cleanString(value, field, { min = 1, max = 80 } = {}) {
  if (typeof value !== "string" || value.trim().length < min || value.trim().length > max) {
    throw new ValidationError(`${field} must be ${min}-${max} characters.`);
  }
  return value.trim();
}

function money(value, field) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000) {
    throw new ValidationError(`${field} must be a number between 0 and 100,000.`);
  }
  return Math.round(amount * 100) / 100;
}

function wholeNumber(value, field, { min = 0, max = 1_000_000 } = {}) {
  const amount = Number(value);
  if (!Number.isInteger(amount) || amount < min || amount > max) {
    throw new ValidationError(`${field} must be a whole number between ${min} and ${max}.`);
  }
  return amount;
}

export function validateServiceInput(input = {}, { partial = false } = {}) {
  const out = {};
  const has = (key) => input[key] !== undefined;

  if (!partial || has("name")) out.name = cleanString(input.name, "name", { min: 2, max: 80 });
  if (has("description")) {
    out.description = typeof input.description === "string" ? input.description.trim().slice(0, 240) : "";
  } else if (!partial) {
    out.description = "";
  }
  if (!partial || has("durationMinutes")) {
    out.durationMinutes = wholeNumber(input.durationMinutes, "durationMinutes", { min: 5, max: 480 });
  }
  if (!partial || has("bufferMinutes")) {
    out.bufferMinutes = wholeNumber(input.bufferMinutes ?? 10, "bufferMinutes", { min: 0, max: 120 });
  }
  if (!partial || has("price")) out.price = money(input.price ?? 0, "price");
  if (has("active")) {
    if (typeof input.active !== "boolean") throw new ValidationError("active must be true or false.");
    out.active = input.active;
  } else if (!partial) {
    out.active = true;
  }
  return out;
}

export function validateBookingInput(input = {}) {
  const serviceId = typeof input.serviceId === "string" ? input.serviceId.trim() : "";
  if (!serviceId) throw new ValidationError("serviceId is required.");

  const staffId = typeof input.staffId === "string" && input.staffId.trim() ? input.staffId.trim() : "any";
  const { date } = parseDate(input.date);
  const startMinutes = parseTime(input.time);

  const customerName = cleanString(input.customerName, "customerName", { min: 2, max: 80 });
  const email = typeof input.email === "string" ? input.email.trim() : "";
  if (!EMAIL_PATTERN.test(email) || email.length > 120) {
    throw new ValidationError("email must be a valid email address.");
  }
  const phone = typeof input.phone === "string" ? input.phone.trim() : "";
  if (!PHONE_PATTERN.test(phone)) {
    throw new ValidationError("phone must be 7-20 characters: digits, spaces and + ( ) - . only.");
  }
  const notes = typeof input.notes === "string" ? input.notes.trim().slice(0, 500) : "";

  return { serviceId, staffId, date, startMinutes, customerName, email, phone, notes };
}

export function validateStatusInput(input = {}) {
  const status = input.status;
  if (!BOOKING_STATUSES.includes(status)) {
    throw new ValidationError(`status must be one of: ${BOOKING_STATUSES.join(", ")}.`);
  }
  return status;
}

// ---- Auth & staff inputs --------------------------------------------------

export const ROLES = ["admin", "staff"];

function cleanEmail(value) {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!EMAIL_PATTERN.test(email) || email.length > 120) {
    throw new ValidationError("email must be a valid email address.");
  }
  return email;
}

function cleanPassword(value) {
  if (typeof value !== "string" || value.length < 8 || value.length > 128) {
    throw new ValidationError("password must be 8-128 characters.");
  }
  return value;
}

export function validateRegisterInput(input = {}) {
  const name = cleanString(input.name, "name", { min: 2, max: 80 });
  const email = cleanEmail(input.email);
  const password = cleanPassword(input.password);
  let role = "staff";
  if (input.role !== undefined) {
    if (!ROLES.includes(input.role)) {
      throw new ValidationError(`role must be one of: ${ROLES.join(", ")}.`);
    }
    role = input.role;
  }
  return { name, email, password, role };
}

export function validateLoginInput(input = {}) {
  const email = cleanEmail(input.email);
  if (typeof input.password !== "string" || input.password.length === 0 || input.password.length > 128) {
    throw new ValidationError("password is required.");
  }
  return { email, password: input.password };
}

export function validateStaffInput(input = {}, { partial = false } = {}) {
  const out = {};
  const has = (key) => input[key] !== undefined;

  if (!partial || has("name")) out.name = cleanString(input.name, "name", { min: 2, max: 80 });
  if (!partial || has("role")) out.role = cleanString(input.role, "role", { min: 2, max: 80 });
  if (!partial || has("workingDays")) {
    const days = input.workingDays;
    if (
      !Array.isArray(days) || days.length === 0 ||
      days.some((d) => !Number.isInteger(d) || d < 0 || d > 6)
    ) {
      throw new ValidationError("workingDays must be a non-empty array of day numbers 0 (Sunday) to 6 (Saturday).");
    }
    out.workingDays = [...new Set(days)].sort((a, b) => a - b);
  }
  if (!partial || has("startTime")) out.startMinutes = parseTime(input.startTime, "startTime");
  if (!partial || has("endTime")) out.endMinutes = parseTime(input.endTime, "endTime");
  if (out.startMinutes !== undefined && out.endMinutes !== undefined && out.endMinutes <= out.startMinutes) {
    throw new ValidationError("endTime must be after startTime.");
  }
  if (has("serviceIds")) {
    if (!Array.isArray(input.serviceIds) || input.serviceIds.some((id) => typeof id !== "string" || !id.trim())) {
      throw new ValidationError("serviceIds must be an array of service id strings.");
    }
    out.serviceIds = [...new Set(input.serviceIds.map((id) => id.trim()))];
  } else if (!partial) {
    out.serviceIds = [];
  }
  if (has("active")) {
    if (typeof input.active !== "boolean") throw new ValidationError("active must be true or false.");
    out.active = input.active;
  } else if (!partial) {
    out.active = true;
  }
  return out;
}
