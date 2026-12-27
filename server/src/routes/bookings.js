import { Router } from "express";
import { rateLimit } from "../middleware/rateLimit.js";

export function bookingsRouter(service) {
  const router = Router();

  router.get("/availability", async (req, res, next) => {
    try {
      const availability = await service.availability({
        serviceId: req.query.serviceId,
        staffId: req.query.staffId || "any",
        date: req.query.date,
      });
      res.json({ availability });
    } catch (err) { next(err); }
  });

  router.get("/", async (req, res, next) => {
    try {
      const bookings = await service.listBookings({
        search: req.query.search,
        status: req.query.status,
        date: req.query.date,
        from: req.query.from,
      });
      res.json({ bookings });
    } catch (err) { next(err); }
  });

  // Public endpoint: guarded by a basic per-IP rate limit.
  router.post("/", rateLimit(), async (req, res, next) => {
    try {
      res.status(201).json({ booking: await service.createBooking(req.body) });
    } catch (err) { next(err); }
  });

  router.patch("/:id/status", async (req, res, next) => {
    try {
      res.json({ booking: await service.updateBookingStatus(req.params.id, req.body) });
    } catch (err) { next(err); }
  });

  return router;
}
