import { randomUUID } from "node:crypto";
import { business } from "../config/business.js";
import { seedData } from "../store/seed.js";
import { ConflictError, HttpError, NotFoundError, ValidationError } from "../utils/errors.js";
import { addDays, dayOfWeek, formatMinutes, parseDate, todayString, weekStart } from "../utils/time.js";
import {
  ACTIVE_STATUSES,
  STATUS_TRANSITIONS,
  validateBookingInput,
  validateServiceInput,
  validateStaffInput,
  validateStatusInput,
} from "../utils/validation.js";

const round2 = (n) => Math.round(n * 100) / 100;
const nowIso = () => new Date().toISOString();
const REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function makeReference() {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += REFERENCE_ALPHABET[Math.floor(Math.random() * REFERENCE_ALPHABET.length)];
  }
  return `SD-${code}`;
}

function decorateBooking(booking) {
  return {
    ...booking,
    time: formatMinutes(booking.startMinutes),
    endTime: formatMinutes(booking.endMinutes),
    durationMinutes: booking.endMinutes - booking.startMinutes,
  };
}

function decorateStaff(member, servicesById) {
  return {
    ...member,
    startTime: formatMinutes(member.startMinutes),
    endTime: formatMinutes(member.endMinutes),
    services: member.serviceIds.map((id) => servicesById.get(id)?.name).filter(Boolean),
  };
}

export class BookingService {
  // `now` is injectable so tests can pin "today" and the current time.
  constructor(store, { now = () => new Date() } = {}) {
    this.store = store;
    this.now = now;
  }

  async seedIfEmpty() {
    const existing = await this.store.listServices();
    if (existing.length > 0) return false;
    const { services, staff, bookings } = seedData();
    for (const service of services) await this.store.createService(service);
    for (const member of staff) await this.store.createStaff(member);
    for (const booking of bookings) await this.store.createBooking(booking);
    return true;
  }

  businessInfo() {
    return {
      name: business.name,
      tagline: business.tagline,
      demo: business.demo,
      openTime: formatMinutes(business.openMinutes),
      closeTime: formatMinutes(business.closeMinutes),
      closedDays: business.closedDays,
      maxAdvanceDays: business.maxAdvanceDays,
    };
  }

  // ---- Services -----------------------------------------------------------

  async listServices({ includeInactive = false } = {}) {
    const services = await this.store.listServices();
    return services
      .filter((s) => includeInactive || s.active)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async createService(input) {
    const data = validateServiceInput(input);
    const services = await this.store.listServices();
    if (services.some((s) => s.name.toLowerCase() === data.name.toLowerCase())) {
      throw new ConflictError(`A service named "${data.name}" already exists.`);
    }
    const timestamp = nowIso();
    return this.store.createService({ id: randomUUID(), ...data, createdAt: timestamp, updatedAt: timestamp });
  }

  async updateService(id, input) {
    const existing = await this.store.getService(id);
    if (!existing) throw new NotFoundError("Service not found.");
    const patch = validateServiceInput(input, { partial: true });
    if (patch.name && patch.name.toLowerCase() !== existing.name.toLowerCase()) {
      const services = await this.store.listServices();
      if (services.some((s) => s.id !== id && s.name.toLowerCase() === patch.name.toLowerCase())) {
        throw new ConflictError(`A service named "${patch.name}" already exists.`);
      }
    }
    return this.store.updateService(id, { ...patch, updatedAt: nowIso() });
  }

  // ---- Staff --------------------------------------------------------------

  async listStaff() {
    const [staff, services] = await Promise.all([this.store.listStaff(), this.store.listServices()]);
    const byId = new Map(services.map((s) => [s.id, s]));
    return staff
      .filter((m) => m.active)
      .map((m) => decorateStaff(m, byId))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async #assertServiceIdsExist(serviceIds) {
    if (!serviceIds?.length) return;
    const services = await this.store.listServices();
    const known = new Set(services.map((s) => s.id));
    const unknown = serviceIds.filter((id) => !known.has(id));
    if (unknown.length > 0) {
      throw new ValidationError(`Unknown service id(s): ${unknown.join(", ")}.`);
    }
  }

  async #decorateOneStaff(member) {
    const services = await this.store.listServices();
    return decorateStaff(member, new Map(services.map((s) => [s.id, s])));
  }

  // Admin-only rota management (enforced in the staff router).
  async createStaffMember(input) {
    const data = validateStaffInput(input);
    await this.#assertServiceIdsExist(data.serviceIds);
    const timestamp = nowIso();
    const member = await this.store.createStaff({
      id: randomUUID(), ...data, createdAt: timestamp, updatedAt: timestamp,
    });
    return this.#decorateOneStaff(member);
  }

  async updateStaffMember(id, input) {
    const existing = await this.store.getStaff(id);
    if (!existing) throw new NotFoundError("Staff member not found.");
    const patch = validateStaffInput(input, { partial: true });
    await this.#assertServiceIdsExist(patch.serviceIds);
    const start = patch.startMinutes ?? existing.startMinutes;
    const end = patch.endMinutes ?? existing.endMinutes;
    if (end <= start) throw new ValidationError("endTime must be after startTime.");
    const updated = await this.store.updateStaff(id, { ...patch, updatedAt: nowIso() });
    return this.#decorateOneStaff(updated);
  }

  // ---- Availability -------------------------------------------------------
  // A slot is only offered when the whole appointment (plus its buffer)
  // fits inside business hours and the staff member's shift, on a day they
  // work, without overlapping an active booking (buffer included both ways).

  #conflicts(bookings, staffId, date, start, endWithBuffer) {
    return bookings.some(
      (b) =>
        b.staffId === staffId &&
        b.date === date &&
        ACTIVE_STATUSES.includes(b.status) &&
        start < b.endMinutes + b.bufferMinutes &&
        b.startMinutes < endWithBuffer
    );
  }

  #staffCanTake(member, service, date, start, bookings) {
    const end = start + service.durationMinutes;
    if (!member.active || !member.serviceIds.includes(service.id)) return false;
    if (!member.workingDays.includes(dayOfWeek(date))) return false;
    if (start < Math.max(business.openMinutes, member.startMinutes)) return false;
    if (end > Math.min(business.closeMinutes, member.endMinutes)) return false;
    return !this.#conflicts(bookings, member.id, date, start, end + service.bufferMinutes);
  }

  async availability({ serviceId, staffId = "any", date } = {}) {
    if (!serviceId) throw new ValidationError("serviceId is required.");
    const parsed = parseDate(date);
    const service = await this.store.getService(serviceId);
    if (!service || !service.active) throw new NotFoundError("Service not found.");

    const today = todayString(this.now());
    if (parsed.date < today) {
      return { date: parsed.date, closed: true, reason: "That date has already passed.", slots: [] };
    }
    if (parsed.date > addDays(today, business.maxAdvanceDays)) {
      return { date: parsed.date, closed: true, reason: `Bookings open ${business.maxAdvanceDays} days ahead.`, slots: [] };
    }
    if (business.closedDays.includes(parsed.dayOfWeek)) {
      return { date: parsed.date, closed: true, reason: "Closed on Sundays.", slots: [] };
    }

    const [staff, bookings] = await Promise.all([this.store.listStaff(), this.store.listBookings()]);
    let candidates = staff.filter((m) => m.active && m.serviceIds.includes(service.id));
    if (staffId !== "any") {
      const member = candidates.find((m) => m.id === staffId);
      if (!member) throw new NotFoundError("That staff member does not offer this service.");
      candidates = [member];
    }
    if (candidates.length === 0) {
      return { date: parsed.date, closed: false, reason: "No staff member offers this service yet.", slots: [] };
    }

    const now = this.now();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const slots = [];
    for (
      let start = business.openMinutes;
      start + service.durationMinutes <= business.closeMinutes;
      start += business.slotStepMinutes
    ) {
      if (parsed.date === today && start <= nowMinutes) continue;
      const freeStaff = candidates.filter((m) => this.#staffCanTake(m, service, parsed.date, start, bookings));
      if (freeStaff.length > 0) {
        slots.push({
          time: formatMinutes(start),
          endTime: formatMinutes(start + service.durationMinutes),
          staffIds: freeStaff.map((m) => m.id),
        });
      }
    }
    return {
      date: parsed.date,
      closed: false,
      reason: slots.length === 0 ? "Fully booked for this service on that day." : null,
      slots,
    };
  }

  // ---- Bookings -----------------------------------------------------------

  async createBooking(input) {
    const data = validateBookingInput(input);
    const service = await this.store.getService(data.serviceId);
    if (!service || !service.active) throw new NotFoundError("Service not found.");

    const today = todayString(this.now());
    if (data.date < today) throw new ValidationError("That date has already passed — pick a future date.");
    if (data.date > addDays(today, business.maxAdvanceDays)) {
      throw new ValidationError(`Bookings open ${business.maxAdvanceDays} days ahead.`);
    }
    if (business.closedDays.includes(dayOfWeek(data.date))) {
      throw new ValidationError("The studio is closed on Sundays — pick another day.");
    }
    const now = this.now();
    if (data.date === today && data.startMinutes <= now.getHours() * 60 + now.getMinutes()) {
      throw new ValidationError("That time has already passed today — pick a later slot.");
    }
    const end = data.startMinutes + service.durationMinutes;
    if (data.startMinutes < business.openMinutes || end > business.closeMinutes) {
      throw new ValidationError(
        `Appointments run ${formatMinutes(business.openMinutes)}–${formatMinutes(business.closeMinutes)}; that slot falls outside opening hours.`
      );
    }

    const [staff, bookings] = await Promise.all([this.store.listStaff(), this.store.listBookings()]);
    let member;
    if (data.staffId === "any") {
      member = staff
        .filter((m) => m.active && m.serviceIds.includes(service.id))
        .sort((a, b) => a.name.localeCompare(b.name))
        .find((m) => this.#staffCanTake(m, service, data.date, data.startMinutes, bookings));
      if (!member) {
        throw new ConflictError("That slot was just taken. Please choose another time.");
      }
    } else {
      member = staff.find((m) => m.id === data.staffId);
      if (!member || !member.active) throw new NotFoundError("Staff member not found.");
      if (!member.serviceIds.includes(service.id)) {
        throw new ValidationError(`${member.name} does not offer ${service.name}.`);
      }
      if (!member.workingDays.includes(dayOfWeek(data.date))) {
        throw new ValidationError(`${member.name} does not work on that day.`);
      }
      if (data.startMinutes < member.startMinutes || end > member.endMinutes) {
        throw new ValidationError(
          `${member.name} works ${formatMinutes(member.startMinutes)}–${formatMinutes(member.endMinutes)}; that slot falls outside their shift.`
        );
      }
      if (this.#conflicts(bookings, member.id, data.date, data.startMinutes, end + service.bufferMinutes)) {
        throw new ConflictError("That slot overlaps an existing booking for this staff member. Please choose another time.");
      }
    }

    const timestamp = nowIso();
    const booking = await this.store.createBooking({
      id: randomUUID(),
      reference: makeReference(),
      serviceId: service.id,
      serviceName: service.name,
      staffId: member.id,
      staffName: member.name,
      date: data.date,
      startMinutes: data.startMinutes,
      endMinutes: end,
      bufferMinutes: service.bufferMinutes,
      price: service.price,
      customerName: data.customerName,
      email: data.email,
      phone: data.phone,
      notes: data.notes,
      status: "pending",
      createdAt: timestamp,
      updatedAt: timestamp,
    });
    return decorateBooking(booking);
  }

  async listBookings({ search = "", status = "", date = "", from = "" } = {}) {
    const bookings = await this.store.listBookings();
    const term = String(search).trim().toLowerCase();
    return bookings
      .map(decorateBooking)
      .filter((b) => {
        if (status && b.status !== status) return false;
        if (date && b.date !== date) return false;
        if (from && b.date < from) return false;
        if (
          term &&
          !`${b.customerName} ${b.email} ${b.phone} ${b.reference} ${b.serviceName} ${b.staffName}`
            .toLowerCase()
            .includes(term)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.startMinutes - b.startMinutes);
  }

  async updateBookingStatus(id, input) {
    const status = validateStatusInput(input);
    const existing = await this.store.getBooking(id);
    if (!existing) throw new NotFoundError("Booking not found.");
    if (existing.status === status) return decorateBooking(existing);
    const allowed = STATUS_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(status)) {
      throw new HttpError(
        422,
        allowed.length === 0
          ? `A ${existing.status} booking is final and cannot become ${status}.`
          : `A ${existing.status} booking can only become: ${allowed.join(", ")}.`
      );
    }
    const updated = await this.store.updateBooking(id, { status, updatedAt: nowIso() });
    return decorateBooking(updated);
  }

  // ---- Stats --------------------------------------------------------------

  async stats() {
    const [bookings, staff] = await Promise.all([this.store.listBookings(), this.store.listStaff()]);
    const today = todayString(this.now());
    const monday = weekStart(today);
    const sunday = addDays(monday, 6);

    const todays = bookings.filter((b) => b.date === today && ACTIVE_STATUSES.concat("completed").includes(b.status));
    const weekRevenue = bookings
      .filter((b) => b.date >= monday && b.date <= sunday && ["confirmed", "completed"].includes(b.status))
      .reduce((sum, b) => sum + b.price, 0);
    const finished = bookings.filter((b) => ["completed", "cancelled", "no-show"].includes(b.status));
    const lost = bookings.filter((b) => ["cancelled", "no-show"].includes(b.status));

    const occupancy = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const date = addDays(today, offset);
      const dow = dayOfWeek(date);
      const capacity = business.closedDays.includes(dow)
        ? 0
        : staff
            .filter((m) => m.active && m.workingDays.includes(dow))
            .reduce(
              (sum, m) =>
                sum +
                Math.max(
                  0,
                  Math.min(business.closeMinutes, m.endMinutes) -
                    Math.max(business.openMinutes, m.startMinutes)
                ),
              0
            );
      const booked = bookings
        .filter((b) => b.date === date && ["pending", "confirmed", "completed"].includes(b.status))
        .reduce((sum, b) => sum + (b.endMinutes - b.startMinutes), 0);
      occupancy.push({
        date,
        dayOfWeek: dow,
        closed: business.closedDays.includes(dow),
        bookedMinutes: booked,
        capacityMinutes: capacity,
        percent: capacity > 0 ? Math.min(100, Math.round((booked / capacity) * 100)) : 0,
      });
    }

    return {
      today,
      todayCount: todays.length,
      pendingCount: bookings.filter((b) => b.status === "pending").length,
      weekRevenue: round2(weekRevenue),
      weekStart: monday,
      cancellationRate: finished.length > 0 ? Math.round((lost.length / finished.length) * 100) : 0,
      occupancy,
    };
  }
}
