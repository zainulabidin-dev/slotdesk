import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { rateLimit } from "../middleware/rateLimit.js";

export function bookingsRouter(service, authService) {
  const router = Router();
  const signedIn = requireAuth(authService);

  // Public: customers check free slots and request a booking.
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

  // Diary list contains customer contact details — staff/admin only.
  router.get("/", signedIn, async (req, res, next) => {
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

  // Confirm/complete/cancel/no-show: staff and admin run the diary.
  router.patch("/:id/status", signedIn, async (req, res, next) => {
    try {
      res.json({ booking: await service.updateBookingStatus(req.params.id, req.body) });
    } catch (err) { next(err); }
  });

  return router;
}
