# SlotDesk — Appointment Booking System

SlotDesk is an appointment booking system for local service businesses —
salons, clinics, consultants, studios. Customers pick a service, a staff
member (or first available), and a genuinely free time slot; the business
runs its day from an admin diary with confirmations, cancellations, KPIs
and a weekly occupancy view.

The demo business is **Marlowe & Finch Studio**, a fictional hair, skin and
massage studio. Every customer, booking and price in the seed data is
**sample data, labelled as such** — there are no real clients behind it.


## Live demo

- **App:** https://slotdesk-dun.vercel.app
- **Source:** https://github.com/zainulabidin-dev/slotdesk
- **Showcase:** https://zain-studio-omega.vercel.app/projects/slotdesk

The live demo runs on seeded sample data (in-memory store), so bookings
reset on cold starts. Set `MONGODB_URI` to persist. The admin diary is
behind sign-in — use the labelled demo accounts below.

## Screenshots

Booking flow, admin diary and mobile views are in
[`docs/screenshots/`](docs/screenshots/) and on the portfolio showcase
above.

## Why the availability can be trusted

The slot grid is not a guess. A time is only offered when the whole
appointment — service duration **plus its turnaround buffer** — fits inside
business hours and the staff member's shift, on a day they actually work,
without overlapping an existing pending/confirmed booking (buffer counted
on both sides). The same checks run again server-side when a booking is
created, so two customers racing for the last slot cannot both win: the
second request gets a `409` and a refreshed grid.

## Features

**Public booking flow**

- Service picker with duration, buffer and price
- Staff picker ("first available" or a named team member; only staff who
  offer the chosen service are shown)
- 14-day date strip (closed Sundays visible but disabled) and a slot grid
  computed by the API from hours, rotas, buffers and existing bookings
- Validated details form (name, email, phone, notes) on client and server
- Confirmation ticket with a reference code (`SD-XXXXXX`), status *pending*

**Admin diary** (staff/admin sign-in — see Authentication below)

- KPI cards: bookings today, awaiting confirmation, this week's takings
  (confirmed/completed), cancellation rate
- Today's schedule and a 7-day occupancy chart (booked share of staffed hours)
- Full diary with search and status filter; confirm / complete / cancel /
  no-show actions following strict status-transition rules
- Services management: add, edit, deactivate/reactivate (never hard-deleted,
  so booking history keeps its meaning)
- Team & rota list with working days, hours and services per person

**Engineering**

- Plain JavaScript throughout — React + Vite client, Node + Express API
- MongoDB-ready via Mongoose when `MONGODB_URI` is set; seeded in-memory
  demo store otherwise (demo data resets on restart — labelled in the UI)
- Authentication with bcrypt-hashed passwords, a JWT session in an
  httpOnly cookie, and role-based access (admin / staff) enforced by the API
- Security headers, JSON body limits, CORS allow-list, a basic per-IP rate
  guard on the public booking endpoint and a stricter one on sign-in
- 26 automated tests (`node:test`): slot generation, buffer handling,
  overlap/conflict rejection, closed-day and past-booking rejection,
  status transitions, validation, stats, API smoke tests, and auth
  (hashing, login, 401/403 gates, registration validation)

## Authentication & roles

Booking an appointment, browsing services/team and checking availability
are **public**. Everything that exposes customer data or changes the
catalogue needs a signed-in account:

| Capability | Public | Staff | Admin |
| --- | :---: | :---: | :---: |
| Book, view services/team, availability | ✓ | ✓ | ✓ |
| Diary list, stats, confirm/complete/cancel bookings | | ✓ | ✓ |
| Add/edit/hide services, rota changes | | | ✓ |
| Create another admin account | | | ✓ |

- Passwords are hashed with **bcrypt** (`bcryptjs`, pure JS) — plaintext is
  never stored, and login errors don't reveal whether an email exists.
- The session is a signed **JWT in an httpOnly cookie** (`SameSite=Lax`,
  `Secure` in production, 12-hour expiry). Sign-in/register attempts are
  rate-limited to 10 per 15 minutes per IP.
- **Self-registration creates staff accounts only** — nobody can register
  themselves as admin. Set `ALLOW_PUBLIC_REGISTRATION=false` so only a
  signed-in admin can create accounts.
- Endpoints: `POST /api/auth/register`, `POST /api/auth/login`,
  `POST /api/auth/logout`, `GET /api/auth/me`.

**Demo accounts (sample data, seeded in-memory only):**

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@slotdesk.demo` | `demo-admin-123` |
| Staff | `staff@slotdesk.demo` | `demo-staff-123` |

These are public demo credentials so the diary can be explored; they are
hashed at seed time and reset with the server. Before any real deployment,
override them (`DEMO_ADMIN_EMAIL`/`DEMO_ADMIN_PASSWORD`,
`DEMO_STAFF_EMAIL`/`DEMO_STAFF_PASSWORD`) or disable seeding entirely with
`SEED_DEMO_ACCOUNTS=false`, and set a real `JWT_SECRET`.

## Run it locally

Requires Node.js 20+.

```bash
npm run install:all     # server + client dependencies
npm run dev:server      # API on http://localhost:4400
npm run dev:client      # web app on http://localhost:5173 (second terminal)
```

Open http://localhost:5173. The client talks to the API on port 4400 in
development (override with `VITE_API_URL`, see `client/.env.example`).

```bash
npm test                # server test suite (node:test)
npm run build           # production client build into client/dist
npm start               # API only (production mode)
```

## Environment variables

Server (`server/.env.example`):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4400` | API port |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Comma-separated CORS origins |
| `MONGODB_URI` | _(empty)_ | Set to persist in MongoDB; empty = in-memory demo |
| `JWT_SECRET` | _(ephemeral)_ | Signs session JWTs; **required in production** |
| `SEED_DEMO_ACCOUNTS` | `true` | Seed the labelled demo logins (in-memory only) |
| `DEMO_ADMIN_EMAIL` / `DEMO_ADMIN_PASSWORD` | demo values | Override the demo admin login |
| `DEMO_STAFF_EMAIL` / `DEMO_STAFF_PASSWORD` | demo values | Override the demo staff login |
| `ALLOW_PUBLIC_REGISTRATION` | `true` | `false` = only an admin can create accounts |

Client (`client/.env.example`): `VITE_API_URL` — API base URL in
development; production builds use same-origin `/api`.

## Architecture

```
slotdesk/
├── api/index.js            Vercel serverless entry (same Express app)
├── client/                 React + Vite single-page app
│   └── src/
│       ├── components/     DateStrip, SlotGrid, BookingTable, KPI cards…
│       ├── views/          BookView, AdminView, ServicesView
│       ├── hooks/          useSlotDesk data loading
│       ├── lib/            API client, formatting, date helpers
│       └── styles/         Appointment-book design system (one CSS file)
├── server/
│   ├── src/
│   │   ├── config/         Environment + demo business configuration
│   │   ├── middleware/     Security headers, errors, rate limit
│   │   ├── routes/         auth, services, staff, bookings (+ availability)
│   │   ├── services/       BookingService (diary rules), AuthService (users/roles)
│   │   ├── store/          MemoryStore / MongoStore / seed data
│   │   └── utils/          Validation, wall-clock time helpers, errors
│   └── tests/              node:test suites (service + API)
├── docs/                   ARCHITECTURE.md, DEPLOYMENT.md, screenshots/
└── vercel.json             Single-deployment build + rewrites
```

Bookings store a local date (`YYYY-MM-DD`) plus start/end minutes from
midnight — business wall-clock time, no timezone conversion surprises.
Each booking snapshots the service name, staff name, price and buffer at
booking time, so editing a service later never rewrites history.

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) ·
Deployment: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)

## Demo limitations (honest list)

- **User accounts are in-memory only.** Demo logins are re-seeded (and
  re-hashed) on every start and self-registered accounts reset on restart
  or serverless cold start, even when bookings persist in MongoDB. A
  production build moves users into the database, disables/overrides the
  demo accounts, sets `JWT_SECRET`, and usually turns public registration
  off. There is no password-reset or email-verification flow yet.
- **In-memory by default.** Without `MONGODB_URI`, data re-seeds on every
  restart (and may reset between serverless invocations). Set the variable
  to persist.
- **No email/SMS reminders or payments.** Prices are "pay at the studio";
  confirmation is a status change in the diary, not a message.
- **Business settings are code, not UI.** Opening hours, closed days and
  staff rotas live in `server/src/config/business.js` and the seed data.
- **Single timezone.** Times are the business's wall clock; customers in
  other timezones see studio time.
