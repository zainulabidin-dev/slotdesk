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
