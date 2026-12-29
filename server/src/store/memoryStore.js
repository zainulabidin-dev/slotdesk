// In-memory repository. Default zero-setup demo mode; data resets on restart.
// Implements the same interface as MongoStore so the service layer does not
// care which one is active.
export class MemoryStore {
  constructor() {
    this.services = new Map();
    this.staff = new Map();
    this.bookings = new Map();
  }

  async listServices() { return [...this.services.values()].map((s) => structuredClone(s)); }
  async getService(id) { const s = this.services.get(id); return s ? structuredClone(s) : null; }
  async createService(service) { this.services.set(service.id, structuredClone(service)); return structuredClone(service); }
  async updateService(id, patch) {
    const existing = this.services.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, id };
    this.services.set(id, structuredClone(updated));
    return structuredClone(updated);
  }

  async listStaff() { return [...this.staff.values()].map((s) => structuredClone(s)); }
  async getStaff(id) { const s = this.staff.get(id); return s ? structuredClone(s) : null; }
  async createStaff(member) { this.staff.set(member.id, structuredClone(member)); return structuredClone(member); }
  async updateStaff(id, patch) {
    const existing = this.staff.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, id };
    this.staff.set(id, structuredClone(updated));
    return structuredClone(updated);
  }

  async listBookings() { return [...this.bookings.values()].map((b) => structuredClone(b)); }
  async getBooking(id) { const b = this.bookings.get(id); return b ? structuredClone(b) : null; }
  async createBooking(booking) { this.bookings.set(booking.id, structuredClone(booking)); return structuredClone(booking); }
  async updateBooking(id, patch) {
    const existing = this.bookings.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, id };
    this.bookings.set(id, structuredClone(updated));
    return structuredClone(updated);
  }
}
