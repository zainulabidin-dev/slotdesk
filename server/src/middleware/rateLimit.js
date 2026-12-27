// Minimal in-memory rate guard for the public booking endpoint: enough to
// stop a naive script flooding the diary, without another dependency.
// Counts are per-process, so on serverless they reset with the instance —
// a real deployment would put this behind the platform or a shared store.
export function rateLimit({ windowMs = 10 * 60 * 1000, max = 120 } = {}) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      return res.status(429).json({ error: "Too many booking attempts. Please wait a few minutes and try again." });
    }
    recent.push(now);
    hits.set(key, recent);
    next();
  };
}
