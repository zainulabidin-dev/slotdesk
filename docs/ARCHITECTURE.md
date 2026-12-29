# SlotDesk architecture

## Shape

One Express app, two ways to run it:

- **Local / long-running server** — `server/src/index.js` listens on `PORT`.
- **Vercel serverless** — `api/index.js` wraps the same `createApp(service)`
  as a single function; `vercel.json` rewrites `/api/*` to it and serves the
  React build as static files, so production is one deployment, one origin.

The React client never computes availability. It renders what
`GET /api/bookings/availability` returns and posts the customer's choice
back; every rule is re-checked on the server at creation time.

## Layers

| Layer | Responsibility |
| --- | --- |
| `routes/` | HTTP shape only: parse query/body, call the service, map errors |
| `services/bookingService.js` | All diary rules: availability, conflicts, transitions, stats |
| `store/` | Persistence behind one interface: `MemoryStore` (demo) or `MongoStore` (Mongoose) |
| `utils/validation.js` | Input validation + status-transition table |
| `utils/time.js` | Wall-clock date/time helpers (no timezone math) |
| `config/business.js` | Demo business: hours, closed days, slot step, advance window |

The service takes an injectable `now()` clock, which is how the test suite
pins "today" to a fixed Monday and tests past-booking rules deterministically.

## Availability algorithm

For a service, date and staff choice, candidate start times step every
15 minutes across business hours. A candidate survives for a staff member
only if **all** of these hold:

1. The staff member is active and offers the service.
2. The date is one of their working days and not a closed day.
3. `start ≥ max(open, shift start)` and `start + duration ≤ min(close, shift end)`.
4. No active (pending/confirmed) booking for that staff member overlaps
   `[start, start + duration + buffer)` — the existing booking's buffer is
   included on its side too, so back-to-back appointments keep their
   turnaround gap whichever order they were made in.
5. The slot is not in the past (today) and not beyond the 60-day window.

"First available" merges candidates across eligible staff and reports which
staff are free per slot; booking with `staffId: "any"` assigns the first
free eligible member (alphabetical, deterministic).

## Booking lifecycle

```
pending ──► confirmed ──► completed
   │            ├────────► no-show
   └────────────┴────────► cancelled
```

Completed, cancelled and no-show are final. Cancelling (or a no-show) frees
the slot immediately because only pending/confirmed bookings block time.
Invalid transitions return `422` with the allowed next states in the message.

## Data model

- **Service** — name, description, durationMinutes, bufferMinutes, price, active.
- **Staff** — name, role, workingDays (0=Sun…6=Sat), start/end minutes,
  serviceIds they can perform, active.
- **Booking** — reference code, service/staff ids **plus snapshots** of
  service name, staff name, price and buffer, date, start/end minutes,
  customer name/email/phone/notes, status, timestamps.

Snapshots mean price or rota edits never rewrite yesterday's diary.

## Stats definitions

- **Bookings today** — today's pending + confirmed + completed.
- **Week takings** — sum of snapshot prices for confirmed/completed
  bookings in the current Monday–Sunday week. An estimate of diary value,
  not collected revenue.
- **Cancellation rate** — (cancelled + no-show) ÷ (completed + cancelled +
  no-show), all-time in the current store.
- **Occupancy** — per day for the next 7 days: booked minutes
  (pending/confirmed/completed) ÷ staffed minutes (sum of shifts clipped
  to business hours). Closed days report zero capacity.

## Security notes

Security headers on every response, 100 KB JSON body limit, CORS
allow-list from `CLIENT_ORIGIN` (plus Vercel's own URLs, with credentials
for the session cookie), a per-IP rate guard (120 booking attempts /
10 min / process) on the public `POST /api/bookings`, and a stricter one
(10 / 15 min) on the credential endpoints. Passwords are bcrypt-hashed;
the session is a JWT in an httpOnly cookie (`SameSite=Lax`, `Secure` in
production). Roles: staff run the diary, admins also manage services,
rotas and admin accounts; self-registration is staff-only. User accounts
are in-memory only (demo logins re-seed on restart) — see the README
limitations before putting real data in it.
