import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { BookingService } from "../src/services/bookingService.js";
import { MemoryStore } from "../src/store/memoryStore.js";
import { addDays, dayOfWeek, todayString } from "../src/utils/time.js";

let server;
let base;
let adminCookie;

before(async () => {
  const service = new BookingService(new MemoryStore());
  await service.seedIfEmpty();
  server = createApp(service).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  // Diary/stats endpoints need a session now: sign in with the seeded
  // labelled demo admin account and reuse its cookie below.
  const login = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "admin@slotdesk.demo", password: "demo-admin-123" }),
  });
  assert.equal(login.status, 200);
  adminCookie = login.headers.get("set-cookie").split(";")[0];
});

after(() => server.close());

async function call(path, options = {}) {
  const res = await fetch(`${base}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  return { status: res.status, headers: res.headers, body: await res.json().catch(() => ({})) };
}

// First open day at least two days out, so seed bookings and "past time"
// rules never interfere with the API flow below.
function futureOpenDay() {
  let date = addDays(todayString(), 2);
  while (dayOfWeek(date) === 0) date = addDays(date, 1);
  return date;
}

test("health, business, services and staff respond", async () => {
  const health = await call("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.body.service, "slotdesk-api");
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");

  const business = await call("/api/business");
  assert.equal(business.body.business.demo, true);
  assert.deepEqual(business.body.business.closedDays, [0]);

  const services = await call("/api/services");
  assert.equal(services.body.services.length, 6);

  const staff = await call("/api/staff");
  assert.equal(staff.body.staff.length, 4);
  assert.ok(staff.body.staff[0].services.length > 0);
});

test("availability, booking creation and conflict over HTTP", async () => {
  const date = futureOpenDay();
  const availability = await call(`/api/bookings/availability?serviceId=svc-cut&staffId=any&date=${date}`);
  assert.equal(availability.status, 200);
  assert.equal(availability.body.availability.closed, false);
  const slot = availability.body.availability.slots[0];
  assert.ok(slot, "expected at least one free slot");

  const payload = {
    serviceId: "svc-cut",
    staffId: slot.staffIds[0],
    date,
    time: slot.time,
    customerName: "Api Tester",
    email: "api@example.com",
    phone: "+44 20 7946 0000",
  };
  const created = await call("/api/bookings", { method: "POST", body: JSON.stringify(payload) });
  assert.equal(created.status, 201);
  assert.equal(created.body.booking.status, "pending");
  assert.match(created.body.booking.reference, /^SD-/);

  const clash = await call("/api/bookings", { method: "POST", body: JSON.stringify(payload) });
  assert.equal(clash.status, 409);
  assert.match(clash.body.error, /overlaps|just taken/);

  // The booked slot disappears from availability for that staff member.
  const after = await call(
    `/api/bookings/availability?serviceId=svc-cut&staffId=${slot.staffIds[0]}&date=${date}`
  );
  assert.ok(!after.body.availability.slots.some((s) => s.time === slot.time));

  // Admin can confirm it, and the diary lists it under search.
  const confirmed = await call(`/api/bookings/${created.body.booking.id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({ status: "confirmed" }),
  });
  assert.equal(confirmed.body.booking.status, "confirmed");

  const found = await call(`/api/bookings?search=${created.body.booking.reference}`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(found.body.bookings.length, 1);
});

test("validation errors, unknown routes and stats", async () => {
  const bad = await call("/api/bookings", {
    method: "POST",
    body: JSON.stringify({ serviceId: "svc-cut", date: futureOpenDay(), time: "10:00", customerName: "X", email: "nope", phone: "1" }),
  });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.error);

  const missing = await call("/api/does-not-exist");
  assert.equal(missing.status, 404);

  const stats = await call("/api/stats", { headers: { Cookie: adminCookie } });
  assert.equal(stats.status, 200);
  assert.equal(stats.body.stats.occupancy.length, 7);
  assert.ok(stats.body.stats.pendingCount >= 1);
});
