// Data layer for the SlotDesk API. Same-origin /api in production
// (single-service Vercel deploy); local dev talks to Express on port 4400.
// credentials: "include" carries the httpOnly session cookie; the token
// itself is never readable from page script.
const API_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.PROD ? "" : "http://localhost:4400")
).replace(/\/$/, "");

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}${path}`, {
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      signal: controller.signal,
      ...options,
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const error = new Error(body.error || `Request failed (${res.status}).`);
      error.status = res.status;
      throw error;
    }
    return body;
  } catch (err) {
    if (err.name === "AbortError") throw new Error("The API took too long to respond. Is the server running?");
    if (err instanceof TypeError) throw new Error("Could not reach the SlotDesk API. Is the server running?");
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export const api = {
  business: async () => (await request("/api/business")).business,
  listServices: async (includeInactive = false) =>
    (await request(`/api/services${includeInactive ? "?includeInactive=1" : ""}`)).services,
  createService: async (input) =>
    (await request("/api/services", { method: "POST", body: JSON.stringify(input) })).service,
  updateService: async (id, patch) =>
    (await request(`/api/services/${id}`, { method: "PATCH", body: JSON.stringify(patch) })).service,
  listStaff: async () => (await request("/api/staff")).staff,
  availability: async ({ serviceId, staffId, date }) =>
    (await request(`/api/bookings/availability?serviceId=${serviceId}&staffId=${staffId}&date=${date}`)).availability,
  listBookings: async () => (await request("/api/bookings")).bookings,
  createBooking: async (input) =>
    (await request("/api/bookings", { method: "POST", body: JSON.stringify(input) })).booking,
  updateBookingStatus: async (id, status) =>
    (await request(`/api/bookings/${id}/status`, { method: "PATCH", body: JSON.stringify({ status }) })).booking,
  stats: async () => (await request("/api/stats")).stats,
  // Auth. Login/register set the session cookie server-side; me() restores
  // the signed-in user on page load (401 = signed out, not an error state).
  login: async (email, password) =>
    (await request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) })).user,
  register: async (name, email, password) =>
    (await request("/api/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) })).user,
  logout: async () => request("/api/auth/logout", { method: "POST", body: "{}" }),
  me: async () => (await request("/api/auth/me")).user,
};
