import { Router } from "express";
import {
  clearSessionCookie,
  optionalAuth,
  requireAuth,
  setSessionCookie,
} from "../middleware/auth.js";
import { authRateLimit } from "../middleware/rateLimit.js";

export function authRouter(authService) {
  const router = Router();

  // Self-registration creates a staff account (admin creation needs a
  // signed-in admin — enforced in AuthService). Registering also signs the
  // new user in, unless an admin created the account for someone else.
  router.post("/register", authRateLimit(), optionalAuth(authService), async (req, res, next) => {
    try {
      const user = await authService.register(req.body, req.user);
      if (!req.user) setSessionCookie(res, user);
      res.status(201).json({ user });
    } catch (err) { next(err); }
  });

  router.post("/login", authRateLimit(), async (req, res, next) => {
    try {
      const user = await authService.login(req.body);
      setSessionCookie(res, user);
      res.json({ user });
    } catch (err) { next(err); }
  });

  router.post("/logout", (req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.get("/me", requireAuth(authService), (req, res) => {
    res.json({ user: req.user });
  });

  return router;
}
