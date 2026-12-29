import { Router } from "express";
import { optionalAuth, requireAuth, requireRole } from "../middleware/auth.js";

export function servicesRouter(service, authService) {
  const router = Router();
  const adminOnly = [requireAuth(authService), requireRole("admin")];

  // Public catalogue read. Hidden (inactive) services are management data,
  // so includeInactive=1 needs a signed-in user.
  router.get("/", optionalAuth(authService), async (req, res, next) => {
    try {
      const includeInactive = req.query.includeInactive === "1";
      if (includeInactive && !req.user) {
        return res.status(401).json({ error: "Sign in required." });
      }
      const services = await service.listServices({ includeInactive });
      res.json({ services });
    } catch (err) { next(err); }
  });

  router.post("/", ...adminOnly, async (req, res, next) => {
    try {
      res.status(201).json({ service: await service.createService(req.body) });
    } catch (err) { next(err); }
  });

  router.patch("/:id", ...adminOnly, async (req, res, next) => {
    try {
      res.json({ service: await service.updateService(req.params.id, req.body) });
    } catch (err) { next(err); }
  });

  return router;
}
