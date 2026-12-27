import test from "node:test";
import assert from "node:assert/strict";
import { BookingService } from "../src/services/bookingService.js";
import { MemoryStore } from "../src/store/memoryStore.js";

// Pin "now" to Monday 28 Dec 2026, 08:00, so date logic is deterministic.
// (27 Dec 2026 is a Sunday; 3 Jan 2027 is the next Sunday.)
const MONDAY = "2026-12-28";
const TUESDAY = "2026-12-29";
const SUNDAY = "2027-01-03";
const pinnedNow = () => new Date(2026, 11, 28, 8, 0, 0);

const stamp = "2026-12-01T10:00:00.000Z";

async function makeService() {
  const store = new MemoryStore();
  await store.createService({
    id: "svc-cut", name: "Haircut & finish", description: "", durationMinutes: 45,
    bufferMinutes: 10, price: 35, active: true, createdAt: stamp, updatedAt: stamp,
  });
  await store.createService({
    id: "svc-colour", name: "Colour & gloss", description: "", durationMinutes: 90,
    bufferMinutes: 15, price: 85, active: true, createdAt: stamp, updatedAt: stamp,
  });
  await store.createStaff({
    id: "stf-ana", name: "Ana Alvarez", role: "Senior stylist", workingDays: [1, 2, 3, 4, 5, 6],
    startMinutes: 9 * 60, endMinutes: 17 * 60, serviceIds: ["svc-cut", "svc-colour"],
    active: true, createdAt: stamp, updatedAt: stamp,
  });
  await store.createStaff({
    id: "stf-ben", name: "Ben Brooks", role: "Barber", workingDays: [1, 3, 5],
    startMinutes: 10 * 60, endMinutes: 18 * 60, serviceIds: ["svc-cut"],
    active: true, createdAt: stamp, updatedAt: stamp,
  });
  return new BookingService(store, { now: pinnedNow });
}

const customer = { customerName: "Test Customer", email: "test@example.com", phone: "+44 20 7946 0000" };
const book = (service, overrides = {}) =>
  service.createBooking({ serviceId: "svc-cut", staffId: "stf-ana", date: MONDAY, time: "10:00", ...customer, ...overrides });

test("availability respects business hours and the staff member's shift", async () => {
  const service = await makeService();
  const { slots, closed } = await service.availability({ serviceId: "svc-cut", staffId: "stf-ana", date: MONDAY });
  assert.equal(closed, false);
  assert.equal(slots[0].time, "09:00");
  // 45-minute service, Ana finishes at 17:00, so the last start is 16:15.
  assert.equal(slots[slots.length - 1].time, "16:15");
  assert.ok(slots.every((s) => s.staffIds.includes("stf-ana")));
});

test("availability removes booked time including the buffer on both sides", async () => {
  const service = await makeService();
  await book(service); // Ana, 10:00–10:45, buffer until 10:55
  const { slots } = await service.availability({ serviceId: "svc-cut", staffId: "stf-ana", date: MONDAY });
  const times = slots.map((s) => s.time);
  assert.ok(times.includes("09:00")); // ends 09:45 + buffer 09:55, clear of 10:00
  assert.ok(!times.includes("09:15")); // would run into the 10:00 booking
  assert.ok(!times.includes("10:00"));
  assert.ok(!times.includes("10:45")); // inside the 10-minute buffer
  assert.ok(times.includes("11:00"));
});

test("any-staff availability merges staff and names who is free", async () => {
  const service = await makeService();
  await book(service); // Ana busy 10:00, Ben (from 10:00) still free
  const { slots } = await service.availability({ serviceId: "svc-cut", staffId: "any", date: MONDAY });
  const ten = slots.find((s) => s.time === "10:00");
  assert.ok(ten);
  assert.deepEqual(ten.staffIds, ["stf-ben"]);
});

test("closed Sunday and past dates return no slots with a reason", async () => {
  const service = await makeService();
  const sunday = await service.availability({ serviceId: "svc-cut", date: SUNDAY });
  assert.equal(sunday.closed, true);
  assert.match(sunday.reason, /Sunday/);
  assert.deepEqual(sunday.slots, []);

  const past = await service.availability({ serviceId: "svc-cut", date: "2026-12-27" });
  assert.equal(past.closed, true);
  assert.match(past.reason, /passed/);
});

test("creating a booking snapshots service details and starts as pending", async () => {
  const service = await makeService();
  const booking = await book(service, { staffId: "any" });
  assert.equal(booking.status, "pending");
  assert.match(booking.reference, /^SD-[A-Z2-9]{6}$/);
  assert.equal(booking.serviceName, "Haircut & finish");
  assert.equal(booking.staffName, "Ana Alvarez"); // first free staff member
  assert.equal(booking.price, 35);
  assert.equal(booking.time, "10:00");
  assert.equal(booking.endTime, "10:45");
});

test("double-booking the same staff member is rejected with 409", async () => {
  const service = await makeService();
  await book(service);
  await assert.rejects(book(service, { time: "10:30" }), (err) => err.status === 409);
  await assert.rejects(book(service, { time: "10:00" }), (err) => err.status === 409);
});

test("buffer-only overlap is rejected, first slot after the buffer is fine", async () => {
  const service = await makeService();
  await book(service); // 10:00–10:45 + 10 min buffer
  await assert.rejects(book(service, { time: "10:45" }), (err) => err.status === 409);
  const after = await book(service, { time: "11:00" });
  assert.equal(after.time, "11:00");
});

test("a cancelled booking frees its slot again", async () => {
  const service = await makeService();
  const first = await book(service);
  await service.updateBookingStatus(first.id, { status: "cancelled" });
  const second = await book(service);
  assert.equal(second.status, "pending");
  assert.notEqual(second.id, first.id);
});

test("past dates, past times and Sundays cannot be booked", async () => {
  const service = await makeService();
  await assert.rejects(book(service, { date: "2026-12-27" }), (err) => err.status === 400);
  await assert.rejects(book(service, { date: SUNDAY }), (err) => err.status === 400 && /Sunday/.test(err.message));
  // "Now" is pinned to 08:00 on Monday; 07:30 is also before opening, so use
  // a same-day time that is in the past relative to a later pinned clock.
  const lateService = new BookingService(service.store, { now: () => new Date(2026, 11, 28, 12, 0, 0) });
  await assert.rejects(
    lateService.createBooking({ serviceId: "svc-cut", staffId: "stf-ana", date: MONDAY, time: "11:00", ...customer }),
    (err) => err.status === 400 && /already passed/.test(err.message)
  );
});

test("staff day off, outside-shift and outside-hours bookings are rejected", async () => {
  const service = await makeService();
  // Ben works Mon/Wed/Fri only.
  await assert.rejects(
    book(service, { staffId: "stf-ben", date: TUESDAY }),
    (err) => err.status === 400 && /does not work/.test(err.message)
  );
  // Ben starts at 10:00.
  await assert.rejects(
    book(service, { staffId: "stf-ben", time: "09:30" }),
    (err) => err.status === 400 && /outside their shift/.test(err.message)
  );
  // 17:30 + 45 min runs past the 18:00 close.
  await assert.rejects(
    book(service, { staffId: "stf-ben", time: "17:30" }),
    (err) => err.status === 400 && /opening hours/.test(err.message)
  );
  // Ben does not offer colour.
  await assert.rejects(
    book(service, { staffId: "stf-ben", serviceId: "svc-colour" }),
    (err) => err.status === 400 && /does not offer/.test(err.message)
  );
});

test("booking validation rejects bad customer details and unknown ids", async () => {
  const service = await makeService();
  await assert.rejects(book(service, { email: "not-an-email" }), (err) => err.status === 400);
  await assert.rejects(book(service, { customerName: "X" }), (err) => err.status === 400);
  await assert.rejects(book(service, { phone: "call me" }), (err) => err.status === 400);
  await assert.rejects(book(service, { date: "28/12/2026" }), (err) => err.status === 400);
  await assert.rejects(book(service, { time: "25:00" }), (err) => err.status === 400);
  await assert.rejects(book(service, { serviceId: "svc-nope" }), (err) => err.status === 404);
  await assert.rejects(book(service, { staffId: "stf-nope" }), (err) => err.status === 404);
});

test("status transitions follow the diary rules", async () => {
  const service = await makeService();
  const booking = await book(service);
  await assert.rejects(
    service.updateBookingStatus(booking.id, { status: "completed" }),
    (err) => err.status === 422
  );
  const confirmed = await service.updateBookingStatus(booking.id, { status: "confirmed" });
  assert.equal(confirmed.status, "confirmed");
  const completed = await service.updateBookingStatus(booking.id, { status: "completed" });
  assert.equal(completed.status, "completed");
  await assert.rejects(
    service.updateBookingStatus(booking.id, { status: "cancelled" }),
    (err) => err.status === 422 && /final/.test(err.message)
  );
  await assert.rejects(
    service.updateBookingStatus(booking.id, { status: "rescheduled" }),
    (err) => err.status === 400
  );
  await assert.rejects(
    service.updateBookingStatus("missing", { status: "confirmed" }),
    (err) => err.status === 404
  );
});

test("services can be created, deactivated and validated", async () => {
  const service = await makeService();
  const created = await service.createService({ name: "Hot towel shave", durationMinutes: 30, price: 22 });
  assert.equal(created.bufferMinutes, 10); // sensible default
  assert.equal(created.active, true);

  await assert.rejects(
    service.createService({ name: "hot towel shave", durationMinutes: 30, price: 22 }),
    (err) => err.status === 409
  );
  await assert.rejects(
    service.createService({ name: "Too short", durationMinutes: 2, price: 5 }),
    (err) => err.status === 400
  );

  await service.updateService(created.id, { active: false });
  const visible = await service.listServices();
  assert.ok(!visible.some((s) => s.id === created.id));
  const all = await service.listServices({ includeInactive: true });
  assert.ok(all.some((s) => s.id === created.id));
  await assert.rejects(
    service.availability({ serviceId: created.id, date: MONDAY }),
    (err) => err.status === 404
  );
});

test("stats count today, pending, week revenue and occupancy", async () => {
  const service = await makeService();
  const first = await book(service);
  await book(service, { time: "12:00", staffId: "stf-ben" });
  await service.updateBookingStatus(first.id, { status: "confirmed" });

  const stats = await service.stats();
  assert.equal(stats.today, MONDAY);
  assert.equal(stats.todayCount, 2);
  assert.equal(stats.pendingCount, 1);
  assert.equal(stats.weekRevenue, 35); // only the confirmed booking counts
  assert.equal(stats.occupancy.length, 7);
  assert.equal(stats.occupancy[0].date, MONDAY);
  assert.equal(stats.occupancy[6].date, SUNDAY);
  assert.equal(stats.occupancy[6].closed, true);
  assert.equal(stats.occupancy[6].capacityMinutes, 0);
  assert.ok(stats.occupancy[0].bookedMinutes >= 90);
});

test("seed data is a believable demo diary", async () => {
  const service = new BookingService(new MemoryStore());
  assert.equal(await service.seedIfEmpty(), true);
  assert.equal(await service.seedIfEmpty(), false); // never double-seeds

  const services = await service.listServices();
  const staff = await service.listStaff();
  const bookings = await service.listBookings();
  assert.equal(services.length, 6);
  assert.equal(staff.length, 4);
  assert.ok(bookings.length >= 14);
  const statuses = new Set(bookings.map((b) => b.status));
  assert.ok(statuses.has("pending") && statuses.has("confirmed") && statuses.has("cancelled"));
  assert.ok(bookings.every((b) => b.customerName.includes("(sample)")));
});
