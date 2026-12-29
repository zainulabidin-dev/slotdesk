import mongoose from "mongoose";

// MongoDB persistence via Mongoose. Enabled only when MONGODB_URI is set;
// otherwise the app runs on the seeded in-memory demo store. Documents keep
// the same plain-object shape the service layer uses with MemoryStore
// (string `id`, ISO timestamps), so both stores are interchangeable.

const serviceSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    durationMinutes: { type: Number, required: true, min: 5 },
    bufferMinutes: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const staffSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, required: true },
    workingDays: { type: [Number], required: true },
    startMinutes: { type: Number, required: true },
    endMinutes: { type: Number, required: true },
    serviceIds: { type: [String], default: [] },
    active: { type: Boolean, default: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

const bookingSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    reference: { type: String, required: true, index: true },
    serviceId: { type: String, required: true, index: true },
    serviceName: { type: String, required: true },
    staffId: { type: String, required: true, index: true },
    staffName: { type: String, required: true },
    date: { type: String, required: true, index: true },
    startMinutes: { type: Number, required: true },
    endMinutes: { type: Number, required: true },
    bufferMinutes: { type: Number, required: true, min: 0 },
    price: { type: Number, required: true, min: 0 },
    customerName: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    notes: { type: String, default: "" },
    status: { type: String, enum: ["pending", "confirmed", "completed", "cancelled", "no-show"], required: true },
    createdAt: { type: String, required: true },
    updatedAt: { type: String, required: true },
  },
  { versionKey: false }
);

function toPlain(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc.toObject ? doc.toObject() : doc;
  return { id: _id, ...rest };
}

export class MongoStore {
  constructor(uri) {
    this.uri = uri;
    this.Service = mongoose.models.SlotDeskService || mongoose.model("SlotDeskService", serviceSchema);
    this.Staff = mongoose.models.SlotDeskStaff || mongoose.model("SlotDeskStaff", staffSchema);
    this.Booking = mongoose.models.SlotDeskBooking || mongoose.model("SlotDeskBooking", bookingSchema);
  }

  async connect() {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(this.uri, { serverSelectionTimeoutMS: 8000 });
    }
  }

  async listServices() { return (await this.Service.find().lean()).map(toPlain); }
  async getService(id) { return toPlain(await this.Service.findById(id).lean()); }
  async createService(service) {
    const { id, ...rest } = service;
    return toPlain(await this.Service.create({ _id: id, ...rest }));
  }
  async updateService(id, patch) {
    return toPlain(await this.Service.findByIdAndUpdate(id, patch, { new: true, runValidators: true }).lean());
  }

  async listStaff() { return (await this.Staff.find().lean()).map(toPlain); }
  async getStaff(id) { return toPlain(await this.Staff.findById(id).lean()); }
  async createStaff(member) {
    const { id, ...rest } = member;
    return toPlain(await this.Staff.create({ _id: id, ...rest }));
  }
  async updateStaff(id, patch) {
    return toPlain(await this.Staff.findByIdAndUpdate(id, patch, { new: true, runValidators: true }).lean());
  }

  async listBookings() { return (await this.Booking.find().lean()).map(toPlain); }
  async getBooking(id) { return toPlain(await this.Booking.findById(id).lean()); }
  async createBooking(booking) {
    const { id, ...rest } = booking;
    return toPlain(await this.Booking.create({ _id: id, ...rest }));
  }
  async updateBooking(id, patch) {
    return toPlain(await this.Booking.findByIdAndUpdate(id, patch, { new: true, runValidators: true }).lean());
  }
}
