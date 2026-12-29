// Minimal in-memory rate guard for public endpoints: enough to stop a
// naive script flooding the diary or guessing passwords, without another
// dependency. Counts are per-process, so on serverless they reset with the
// instance — a real deployment would put this behind the platform or a
// shared store.
export function rateLimit({
  windowMs = 10 * 60 * 1000,
  max = 120,
  message = "Too many booking attempts. Please wait a few minutes and try again.",
} = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({ error: message });
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}

// Stricter guard for credential endpoints: 10 attempts per 15 minutes per IP.
export function authRateLimit() {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "Too many sign-in attempts. Please wait 15 minutes and try again.",
  });
}
