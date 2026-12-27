import { Router } from "express";

export function staffRouter(service) {
  const router = Router();

  router.get("/", async (req, res, next) => {
    try {
      res.json({ staff: await service.listStaff() });
    } catch (err) { next(err); }
  });

  return router;
}
