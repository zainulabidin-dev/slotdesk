import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";

export function staffRouter(service, authService) {
  const router = Router();
  const adminOnly = [requireAuth(authService), requireRole("admin")];

  // Public rota read (names, hours, services) for the booking flow.
  router.get("/", async (req, res, next) => {
    try {
      res.json({ staff: await service.listStaff() });
    } catch (err) { next(err); }
  });

  // Rota changes are admin-only.
  router.post("/", ...adminOnly, async (req, res, next) => {
    try {
      res.status(201).json({ staff: await service.createStaffMember(req.body) });
    } catch (err) { next(err); }
  });

  router.patch("/:id", ...adminOnly, async (req, res, next) => {
    try {
      res.json({ staff: await service.updateStaffMember(req.params.id, req.body) });
    } catch (err) { next(err); }
  });

  return router;
}
