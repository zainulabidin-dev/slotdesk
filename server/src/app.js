import express from "express";
import cors from "cors";
import { config } from "./config/env.js";
import { servicesRouter } from "./routes/services.js";
import { staffRouter } from "./routes/staff.js";
import { bookingsRouter } from "./routes/bookings.js";
import { securityHeaders } from "./middleware/security.js";
import { errorHandler, notFound } from "./middleware/errors.js";

export function createApp(service) {
  const app = express();
  app.disable("x-powered-by");
  app.use(securityHeaders);
  app.use(cors({ origin: config.clientOrigins }));
  app.use(express.json({ limit: "100kb" }));

  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "slotdesk-api", time: new Date().toISOString() });
  });
  app.get("/api/business", (req, res) => {
    res.json({ business: service.businessInfo() });
  });
  app.use("/api/services", servicesRouter(service));
  app.use("/api/staff", staffRouter(service));
  app.use("/api/bookings", bookingsRouter(service));
  app.get("/api/stats", async (req, res, next) => {
    try { res.json({ stats: await service.stats() }); } catch (err) { next(err); }
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
