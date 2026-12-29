import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { AuthService, publicUser } from "../src/services/authService.js";
import { BookingService } from "../src/services/bookingService.js";
import { MemoryStore } from "../src/store/memoryStore.js";

let server;
let base;
let authService;

before(async () => {
  const service = new BookingService(new MemoryStore());
  await service.seedIfEmpty();
  authService = new AuthService();
  server = createApp(service, authService).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

async function call(path, { cookie, ...options } = {}) {
  const res = await fetch(`${base}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...options,
  });
  return { status: res.status, headers: res.headers, body: await res.json().catch(() => ({})) };
}

const post = (path, body, cookie) =>
  call(path, { method: "POST", body: JSON.stringify(body), cookie });

function sessionCookie(res) {
  const header = res.headers.get("set-cookie") || "";
  return header.split(";")[0];
}

async function login(email, password) {
  const res = await post("/api/auth/login", { email, password });
  return { ...res, cookie: sessionCookie(res) };
}

test("seeded demo passwords are bcrypt hashes, never plaintext", () => {
  const admin = authService.getByEmail("admin@slotdesk.demo");
  const staff = authService.getByEmail("staff@slotdesk.demo");
  assert.equal(admin.role, "admin");
  assert.equal(staff.role, "staff");
  assert.equal(admin.demo, true);
  for (const [user, plaintext] of [[admin, "demo-admin-123"], [staff, "demo-staff-123"]]) {
    assert.match(user.passwordHash, /^\$2[aby]\$10\$/);
    assert.notEqual(user.passwordHash, plaintext);
    assert.ok(!JSON.stringify(user).includes(plaintext));
    assert.equal(publicUser(user).passwordHash, undefined);
  }
});

test("login succeeds, sets an httpOnly SameSite=Lax cookie, and /auth/me resolves it", async () => {
  const res = await login("admin@slotdesk.demo", "demo-admin-123");
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, "admin@slotdesk.demo");
  assert.equal(res.body.user.role, "admin");
  assert.equal(res.body.user.passwordHash, undefined);

  const setCookie = res.headers.get("set-cookie");
  assert.match(setCookie, /slotdesk_session=/);
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Lax/i);

  const me = await call("/api/auth/me", { cookie: res.cookie });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, "admin@slotdesk.demo");
});

test("wrong password and unknown email both get the same 401", async () => {
  const wrong = await post("/api/auth/login", { email: "admin@slotdesk.demo", password: "not-the-password" });
  assert.equal(wrong.status, 401);
  assert.match(wrong.body.error, /Invalid email or password/);
  assert.equal(wrong.headers.get("set-cookie"), null);

  const unknown = await post("/api/auth/login", { email: "nobody@slotdesk.demo", password: "demo-admin-123" });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.body.error, wrong.body.error);
});

test("admin APIs reject anonymous callers with 401 while public reads stay open", async () => {
  for (const [method, path, body] of [
    ["GET", "/api/bookings"],
    ["GET", "/api/stats"],
    ["GET", "/api/services?includeInactive=1"],
    ["GET", "/api/auth/me"],
    ["PATCH", "/api/bookings/bkg-seed-01/status", { status: "confirmed" }],
    ["POST", "/api/services", { name: "Nope", durationMinutes: 30, price: 10 }],
    ["PATCH", "/api/services/svc-cut", { price: 1 }],
    ["POST", "/api/staff", { name: "Nope", role: "Stylist", workingDays: [1], startTime: "09:00", endTime: "17:00" }],
  ]) {
    const res = await call(path, { method, body: body ? JSON.stringify(body) : undefined });
    assert.equal(res.status, 401, `${method} ${path} should be 401, got ${res.status}`);
  }

  // Tampered session cookie is no session at all.
  const forged = await call("/api/bookings", { cookie: "slotdesk_session=not.a.real-token" });
  assert.equal(forged.status, 401);

  const services = await call("/api/services");
  assert.equal(services.status, 200);
  assert.equal(services.body.services.length, 6);
  const staff = await call("/api/staff");
  assert.equal(staff.status, 200);
  assert.equal(staff.body.staff.length, 4);
});

test("staff can run the diary but admin-only mutations return 403", async () => {
  const { cookie, status } = await login("staff@slotdesk.demo", "demo-staff-123");
  assert.equal(status, 200);

  assert.equal((await call("/api/bookings", { cookie })).status, 200);
  assert.equal((await call("/api/stats", { cookie })).status, 200);
  assert.equal((await call("/api/services?includeInactive=1", { cookie })).status, 200);

  const createService = await post("/api/services", { name: "Staff attempt", durationMinutes: 30, price: 10 }, cookie);
  assert.equal(createService.status, 403);

  const editService = await call("/api/services/svc-cut", {
    method: "PATCH", body: JSON.stringify({ price: 1 }), cookie,
  });
  assert.equal(editService.status, 403);

  const createStaff = await post("/api/staff", {
    name: "Staff attempt", role: "Stylist", workingDays: [1], startTime: "09:00", endTime: "17:00",
  }, cookie);
  assert.equal(createStaff.status, 403);
});

test("admin can create services and staff members", async () => {
  const { cookie } = await login("admin@slotdesk.demo", "demo-admin-123");

  const service = await post("/api/services", {
    name: "Hot towel shave", durationMinutes: 30, bufferMinutes: 5, price: 22,
  }, cookie);
  assert.equal(service.status, 201);
  assert.equal(service.body.service.name, "Hot towel shave");

  const member = await post("/api/staff", {
    name: "Test Barber", role: "Barber", workingDays: [1, 2, 3],
    startTime: "09:00", endTime: "17:00", serviceIds: ["svc-beard"],
  }, cookie);
  assert.equal(member.status, 201);
  assert.equal(member.body.staff.startTime, "09:00");
  assert.deepEqual(member.body.staff.services, ["Beard trim & hot towel"]);

  const badShift = await post("/api/staff", {
    name: "Bad Shift", role: "Barber", workingDays: [1], startTime: "17:00", endTime: "09:00",
  }, cookie);
  assert.equal(badShift.status, 400);
});

test("register validation: bad input 400, admin self-registration 403, duplicate 409", async () => {
  const badEmail = await post("/api/auth/register", { name: "New Person", email: "nope", password: "long-enough-1" });
  assert.equal(badEmail.status, 400);

  const shortPassword = await post("/api/auth/register", { name: "New Person", email: "new@example.com", password: "short" });
  assert.equal(shortPassword.status, 400);
  assert.match(shortPassword.body.error, /password must be 8-128/);

  const missingName = await post("/api/auth/register", { email: "new@example.com", password: "long-enough-1" });
  assert.equal(missingName.status, 400);

  const badRole = await post("/api/auth/register", {
    name: "New Person", email: "new@example.com", password: "long-enough-1", role: "owner",
  });
  assert.equal(badRole.status, 400);

  const selfAdmin = await post("/api/auth/register", {
    name: "Sneaky Admin", email: "sneaky@example.com", password: "long-enough-1", role: "admin",
  });
  assert.equal(selfAdmin.status, 403);
  assert.equal(authService.getByEmail("sneaky@example.com"), null);

  const duplicate = await post("/api/auth/register", {
    name: "Copy Cat", email: "admin@slotdesk.demo", password: "long-enough-1",
  });
  assert.equal(duplicate.status, 409);
});

test("register creates a staff account, signs it in, and logout clears the cookie", async () => {
  const registered = await post("/api/auth/register", {
    name: "New Staff", email: "new.staff@example.com", password: "long-enough-1",
  });
  assert.equal(registered.status, 201);
  assert.equal(registered.body.user.role, "staff");
  assert.equal(registered.body.user.passwordHash, undefined);
  const cookie = sessionCookie(registered);
  assert.match(cookie, /^slotdesk_session=/);

  const me = await call("/api/auth/me", { cookie });
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, "new.staff@example.com");

  // The new credentials work through the normal login path too.
  const relogin = await login("new.staff@example.com", "long-enough-1");
  assert.equal(relogin.status, 200);

  const logout = await post("/api/auth/logout", {}, cookie);
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get("set-cookie"), /slotdesk_session=;/);

  const anonymous = await call("/api/auth/me");
  assert.equal(anonymous.status, 401);
});
