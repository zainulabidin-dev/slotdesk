# Changelog

## Premium UI redesign — 2026-12-29

- "Plum & Brass Atelier" identity: plum-lacquer top bar with brass foil, ivory paper parallax layers, pointer-tracked CSS 3D tilt + sheen on service/team/KPI/ticket/summary cards (`useTilt`), tactile date/slot chips, perforated summary ticket, shine/press micro-interactions, entrance motion, `prefers-reduced-motion` fallback, responsive hardening 320–1920px. Function, data and auth unchanged.


## QA responsive fix — 2026-12-29

- Fixed horizontal overflow on mobile/tablet: grid items (`.book-layout > *`, panels, auto-fill grids) now `min-width: 0` so they shrink below content min-width instead of forcing a ~1022px layout. Verified by live CSS injection at 320/375/768px.
- Accessibility: added a skip-to-content link and a page `h1` (visually hidden, brand styling unchanged); main landmark is now focusable via the skip link.

## 1.1.0 — Authentication & roles (2026-12-29)

- Register/login/logout/`/auth/me` with bcrypt-hashed passwords
  (`bcryptjs`) and a JWT session in an httpOnly cookie (`SameSite=Lax`,
  `Secure` in production, 12-hour expiry).
- Role-based access enforced by the API: public booking/services/team
  reads stay open; diary list, stats and booking-status changes need
  staff or admin; service and rota mutations (including new admin-only
  staff create/update endpoints) need admin. Self-registration creates
  staff accounts only.
- Labelled demo accounts seeded in-memory only
  (`admin@slotdesk.demo` / `staff@slotdesk.demo`), overridable or
  disable-able via env (`DEMO_*`, `SEED_DEMO_ACCOUNTS`); `JWT_SECRET`
  documented in `.env.example`.
- Client: sign-in view with labelled demo-credential hints, gated admin
  diary, role-aware services management, sign-out.
- Stricter rate limit on credential endpoints (10/15 min/IP); test suite
  grows from 18 to 26 with auth coverage (hashing, login, 401/403,
  registration validation).

## 1.0.0 — Initial release

- Public booking flow: service, staff (or first available), 14-day date
  strip, API-computed slot grid, validated details form, confirmation
  ticket with reference code.
- Server-side double-booking prevention with per-service buffer time,
  staff rotas, business hours, closed Sundays and past-slot rejection.
- Admin diary: KPI cards, today's schedule, 7-day occupancy chart,
  searchable/filterable bookings with confirm/complete/cancel/no-show
  actions under strict status-transition rules.
- Services management (add/edit/deactivate) and team & rota list.
- MongoDB-ready persistence via Mongoose (`MONGODB_URI`); seeded in-memory
  demo store otherwise, labelled in the UI.
- Security headers, CORS allow-list and a basic rate guard on the public
  booking endpoint.
- 18 automated tests covering availability, conflicts, buffers, closed
  days, transitions, validation, stats and the HTTP API.

## 2026-12-29
- Universal Master Instructions audit completed; already had security headers/rate limiting, verified in audit.

## 2026-12-29 (Infra + MongoDB integration test)
- Added MIT `LICENSE` and GitHub Actions CI (`.github/workflows/ci.yml`: install, test, check, build). Not pushed/deployed in this change.
- `server/tests/mongo.integration.test.js`: real-MongoDB CRUD/validation/index test for MongoStore, skipped unless `MONGODB_URI` is set; update methods now run schema validators (`runValidators: true`).
