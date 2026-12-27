import { Router } from "express";

export function servicesRouter(service) {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      const services = await service.listServices({ includeInactive: req.query.includeInactive === "1" });
      res.json({ services });
    } catch (err) { next(err); }
  });

  router.post("/", async (req, res, next) => {
    try {
      res.status(201).json({ service: await service.createService(req.body) });
    } catch (err) { next(err); }
  });

  router.patch("/:id", async (req, res, next) => {
    try {
      res.json({ service: await service.updateService(req.params.id, req.body) });
    } catch (err) { next(err); }
  });

  return router;
}
