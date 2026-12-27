// Demo seed data. "Marlowe & Finch Studio" and every customer below are
// invented sample data for demonstration — labelled as demo in the UI and
// README. Dates are generated relative to today (skipping Sundays, when the
// studio is closed) so the diary always looks like a working week.
import { addDays, dayOfWeek, todayString } from "../utils/time.js";

function openDay(offset, workingDays = [1, 2, 3, 4, 5, 6]) {
  // The date `offset` working days from today for a staff member with the
  // given rota (offset 0 = today, or their next working day). Sundays are
  // always closed.
  let date = todayString();
  let remaining = offset;
  for (;;) {
    const dow = dayOfWeek(date);
    if (dow !== 0 && workingDays.includes(dow)) {
      if (remaining === 0) return date;
      remaining -= 1;
    }
    date = addDays(date, 1);
  }
}

function daysAgo(days, hour = 10) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 15, 0, 0);
  return date.toISOString();
}

const at = (hour, minute = 0) => hour * 60 + minute;

export function seedData() {
  const stamp = daysAgo(30);

  const services = [
    { id: "svc-cut", name: "Haircut & finish", description: "Consultation, precision cut, wash and styled finish.", durationMinutes: 45, bufferMinutes: 10, price: 35, active: true },
    { id: "svc-colour", name: "Colour & gloss", description: "Full colour or gloss treatment with toner and blow-dry.", durationMinutes: 90, bufferMinutes: 15, price: 85, active: true },
    { id: "svc-beard", name: "Beard trim & hot towel", description: "Shape, detail work and a traditional hot-towel finish.", durationMinutes: 30, bufferMinutes: 5, price: 20, active: true },
    { id: "svc-skin", name: "Skin consultation", description: "One-to-one skin analysis and a written care plan.", durationMinutes: 30, bufferMinutes: 10, price: 25, active: true },
    { id: "svc-massage", name: "Deep-tissue massage", description: "Focused pressure work for back, neck and shoulders.", durationMinutes: 60, bufferMinutes: 15, price: 60, active: true },
    { id: "svc-manicure", name: "Express manicure", description: "Shape, cuticle care and polish in a lunch-break slot.", durationMinutes: 40, bufferMinutes: 5, price: 28, active: true },
  ].map((s) => ({ ...s, createdAt: stamp, updatedAt: stamp }));

  const staff = [
    { id: "stf-marlowe", name: "Elena Marlowe", role: "Senior stylist", workingDays: [1, 2, 3, 4, 5, 6], startMinutes: at(9), endMinutes: at(17), serviceIds: ["svc-cut", "svc-colour", "svc-beard"] },
    { id: "stf-finch", name: "Tomas Finch", role: "Barber", workingDays: [1, 2, 3, 4, 5], startMinutes: at(10), endMinutes: at(18), serviceIds: ["svc-cut", "svc-beard"] },
    { id: "stf-osei", name: "Amara Osei", role: "Skin & massage therapist", workingDays: [2, 3, 4, 5, 6], startMinutes: at(9), endMinutes: at(16), serviceIds: ["svc-skin", "svc-massage"] },
    { id: "stf-lindqvist", name: "Freya Lindqvist", role: "Nail technician", workingDays: [1, 3, 4, 6], startMinutes: at(9, 30), endMinutes: at(17, 30), serviceIds: ["svc-manicure", "svc-skin"] },
  ].map((s) => ({ ...s, active: true, createdAt: stamp, updatedAt: stamp }));

  const serviceById = new Map(services.map((s) => [s.id, s]));
  const staffById = new Map(staff.map((s) => [s.id, s]));

  // [openDayOffset, start, serviceId, staffId, customer, status]
  const plan = [
    [0, at(9, 30), "svc-cut", "stf-marlowe", "Priya Nair (sample)", "confirmed"],
    [0, at(11), "svc-massage", "stf-osei", "Daniel Okafor (sample)", "confirmed"],
    [0, at(13, 30), "svc-beard", "stf-finch", "Marcus Webb (sample)", "pending"],
    [0, at(15), "svc-manicure", "stf-lindqvist", "Sofia Reyes (sample)", "confirmed"],
    [1, at(10), "svc-colour", "stf-marlowe", "Hannah Doyle (sample)", "confirmed"],
    [1, at(12, 30), "svc-skin", "stf-osei", "Yusuf Ahmed (sample)", "pending"],
    [1, at(16), "svc-cut", "stf-finch", "Grace Liu (sample)", "confirmed"],
    [2, at(9), "svc-massage", "stf-osei", "Oliver Bennett (sample)", "pending"],
    [2, at(14), "svc-cut", "stf-marlowe", "Meera Krishnan (sample)", "confirmed"],
    [3, at(11, 30), "svc-manicure", "stf-lindqvist", "Clara Novak (sample)", "pending"],
    [3, at(15, 30), "svc-beard", "stf-finch", "Tom Ellery (sample)", "cancelled"],
    [4, at(10, 30), "svc-colour", "stf-marlowe", "Aisha Bello (sample)", "confirmed"],
    [5, at(13), "svc-skin", "stf-lindqvist", "Jonas Weber (sample)", "pending"],
    [6, at(12), "svc-massage", "stf-osei", "Lucia Ferrero (sample)", "confirmed"],
  ];

  const bookings = plan.map(([offset, start, serviceId, staffId, customerName, status], index) => {
    const service = serviceById.get(serviceId);
    const member = staffById.get(staffId);
    return {
      id: `bkg-seed-${String(index + 1).padStart(2, "0")}`,
      reference: `SD-DEMO${String(index + 1).padStart(2, "0")}`,
      serviceId,
      serviceName: service.name,
      staffId,
      staffName: member.name,
      date: openDay(offset, member.workingDays),
      startMinutes: start,
      endMinutes: start + service.durationMinutes,
      bufferMinutes: service.bufferMinutes,
      price: service.price,
      customerName,
      email: `sample${index + 1}@example.com`,
      phone: "+44 20 7946 0000",
      notes: index === 4 ? "Patch test done last visit (sample note)." : "",
      status,
      createdAt: daysAgo(3),
      updatedAt: daysAgo(1),
    };
  });

  // One finished appointment yesterday so completed/no-show history and the
  // cancellation rate have something real to count.
  const yesterday = addDays(todayString(), -1);
  if (dayOfWeek(yesterday) !== 0) {
    const service = serviceById.get("svc-cut");
    bookings.push(
      {
        id: "bkg-seed-15", reference: "SD-DEMO15", serviceId: "svc-cut", serviceName: service.name,
        staffId: "stf-marlowe", staffName: "Elena Marlowe", date: yesterday,
        startMinutes: at(10), endMinutes: at(10) + service.durationMinutes,
        bufferMinutes: service.bufferMinutes, price: service.price,
        customerName: "Ruth Adeyemi (sample)", email: "sample15@example.com",
        phone: "+44 20 7946 0000", notes: "", status: "completed",
        createdAt: daysAgo(4), updatedAt: daysAgo(1),
      },
      {
        id: "bkg-seed-16", reference: "SD-DEMO16", serviceId: "svc-beard", serviceName: "Beard trim & hot towel",
        staffId: "stf-finch", staffName: "Tomas Finch", date: yesterday,
        startMinutes: at(14), endMinutes: at(14, 30),
        bufferMinutes: 5, price: 20,
        customerName: "Kofi Mensah (sample)", email: "sample16@example.com",
        phone: "+44 20 7946 0000", notes: "", status: "no-show",
        createdAt: daysAgo(4), updatedAt: daysAgo(1),
      }
    );
  }

  return { services, staff, bookings };
}
