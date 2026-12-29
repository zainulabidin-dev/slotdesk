// MongoDB integration test for MongoStore (CRUD + validation + indexes).
//
// Skipped unless MONGODB_URI is set, so the normal unit suite and CI stay
// dependency-free. Run it against any real MongoDB, e.g. a local mongod,
// MongoDB Atlas, or an ephemeral mongodb-memory-server instance:
//
//   MONGODB_URI=mongodb://127.0.0.1:27017/slotdesk-test npm test
//
// It writes only documents with ids prefixed "itest-" and removes them
// afterwards. Never point it at a production database.
import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import { MongoStore } from "../src/store/mongoStore.js";

const uri = process.env.MONGODB_URI;
const stamp = new Date().toISOString();

test("MongoStore CRUD, validation and indexes against real MongoDB", { skip: !uri && "MONGODB_URI not set" }, async (t) => {
  const store = new MongoStore(uri);
  await store.connect();
  t.after(async () => {
    await store.Service.deleteMany({ _id: /^itest-/ });
    await store.Staff.deleteMany({ _id: /^itest-/ });
    await store.Booking.deleteMany({ _id: /^itest-/ });
    await mongoose.disconnect();
  });

  // Create + read back (service, staff, booking)
  const service = await store.createService({
    id: "itest-service", name: "Integration Cut", description: "test",
    durationMinutes: 30, bufferMinutes: 5, price: 25, active: true,
    createdAt: stamp, updatedAt: stamp,
  });
  assert.equal(service.id, "itest-service");
  assert.equal((await store.getService("itest-service")).name, "Integration Cut");
  assert.ok((await store.listServices()).some((s) => s.id === "itest-service"));

  await store.createStaff({
    id: "itest-staff", name: "Test Staff", role: "Stylist",
    workingDays: [1, 2, 3], startMinutes: 540, endMinutes: 1020,
    serviceIds: ["itest-service"], active: true, createdAt: stamp, updatedAt: stamp,
  });
  assert.equal((await store.getStaff("itest-staff")).role, "Stylist");

  const booking = await store.createBooking({
    id: "itest-booking", reference: "ITEST-001", serviceId: "itest-service",
    serviceName: "Integration Cut", staffId: "itest-staff", staffName: "Test Staff",
    date: "2027-01-04", startMinutes: 600, endMinutes: 630, bufferMinutes: 5,
    price: 25, customerName: "Test Customer", email: "test@example.com",
    phone: "+1 555 010 2030", notes: "", status: "pending",
    createdAt: stamp, updatedAt: stamp,
  });
  assert.equal(booking.reference, "ITEST-001");

  // Update path
  const updated = await store.updateBooking("itest-booking", { status: "confirmed", updatedAt: stamp });
  assert.equal(updated.status, "confirmed");
  const repriced = await store.updateService("itest-service", { price: 30, updatedAt: stamp });
  assert.equal(repriced.price, 30);

  // Schema validation rejects bad documents
  await assert.rejects(() => store.createService({
    id: "itest-bad-service", durationMinutes: 30, bufferMinutes: 0, price: 10,
    createdAt: stamp, updatedAt: stamp,
  }), (e) => /validation failed/i.test(e.message)); // missing required name
  await assert.rejects(() => store.createService({
    id: "itest-bad-price", name: "Bad", durationMinutes: 30, bufferMinutes: 0,
    price: -1, createdAt: stamp, updatedAt: stamp,
  }), (e) => /validation failed/i.test(e.message)); // price min 0
  await assert.rejects(() => store.createBooking({
    id: "itest-bad-booking", reference: "ITEST-002", serviceId: "itest-service",
    serviceName: "Integration Cut", staffId: "itest-staff", staffName: "Test Staff",
    date: "2027-01-04", startMinutes: 660, endMinutes: 690, bufferMinutes: 5,
    price: 25, customerName: "Test", email: "test@example.com", phone: "1",
    status: "not-a-status", createdAt: stamp, updatedAt: stamp,
  }), (e) => /validation failed/i.test(e.message)); // status enum

  // Duplicate primary key is rejected by MongoDB
  await assert.rejects(() => store.createService({
    id: "itest-service", name: "Dupe", durationMinutes: 30, bufferMinutes: 0,
    price: 10, createdAt: stamp, updatedAt: stamp,
  }), (e) => /duplicate key/i.test(e.message));

  // Declared indexes actually exist in MongoDB
  await store.Booking.createIndexes();
  const indexes = await store.Booking.collection.indexes();
  const indexedFields = indexes.flatMap((i) => Object.keys(i.key));
  for (const field of ["reference", "serviceId", "staffId", "date"]) {
    assert.ok(indexedFields.includes(field), `missing index on bookings.${field}`);
  }
});
