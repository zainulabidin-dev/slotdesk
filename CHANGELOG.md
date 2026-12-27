# Changelog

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
