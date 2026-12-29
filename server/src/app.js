import express from "express";
import cors from "cors";
import { config } from "./config/env.js";
import { authRouter } from "./routes/auth.js";
import { servicesRouter } from "./routes/services.js";
import { staffRouter } from "./routes/staff.js";
import { bookingsRouter } from "./routes/bookings.js";
import { requireAuth } from "./middleware/auth.js";
import { securityHeaders } from "./middleware/security.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { AuthService } from "./services/authService.js";

// Public: health, business info, services/staff read, availability and
// booking creation. Everything else — diary list, booking status changes,
// stats, service/staff mutations — needs a signed-in staff or admin user,
// with catalogue/rota mutations restricted to admin (see the routers).
export function createApp(service, authService = new AuthService()) {
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeaders);
  // credentials: true so the browser sends the httpOnly session cookie on
  // cross-origin dev calls (Vite :5173 -> API :4400); origins stay allow-listed.
  app.use(cors({ origin: config.clientOrigins, credentials: true }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "slotdesk-api", time: new Date().toISOString() });
  });
  app.get("/api/business", (req, res) => {
    res.json({ business: service.businessInfo() });
  });
  app.use("/api/auth", authRouter(authService));
  app.use("/api/services", servicesRouter(service, authService));
  app.use("/api/staff", staffRouter(service, authService));
  app.use("/api/bookings", bookingsRouter(service, authService));
  app.get("/api/stats", requireAuth(authService), async (req, res, next) => {
    try { res.json({ stats: await service.stats() }); } catch (err) { next(err); }
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
