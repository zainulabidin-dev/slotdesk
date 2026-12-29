# Deploying SlotDesk

SlotDesk deploys as **one Vercel project**: the React build is served as
static files and the Express API runs as a single serverless function
(`api/index.js`), so the browser talks to `/api` on the same origin.

## Vercel

1. Import the repository into Vercel. No framework preset is needed —
   `vercel.json` already sets the install command, build command
   (`npm --prefix client run build`), output directory (`client/dist`)
   and the `/api/*` + SPA rewrites.
2. Deploy. With no environment variables the app runs in **demo mode**:
   seeded sample data in memory, resetting on cold starts. The UI says so.
3. To persist real bookings, create a MongoDB database (e.g. Atlas free
   tier), then set in Vercel project settings:
   - `MONGODB_URI` — the connection string (keep it only in Vercel's
     environment settings, never in the repo).
   - Optionally `CLIENT_ORIGIN` if the client is ever served from another
     origin; same-origin deploys need nothing.
4. Redeploy. On first request against an empty database the demo seed is
   inserted once; after that the diary is yours.

## Any Node host

```bash
npm run install:all
npm run build            # client/dist
MONGODB_URI=... npm start   # API on $PORT (default 4400)
```

Serve `client/dist` from any static host and point the build at the API
with `VITE_API_URL=https://your-api.example` (rebuild after setting it —
Vite inlines it), and set the API's `CLIENT_ORIGIN` to the site's origin.

## Before real customers

- Set a real `JWT_SECRET`, and override or disable the seeded demo
  accounts (`DEMO_*` / `SEED_DEMO_ACCOUNTS=false`). Consider
  `ALLOW_PUBLIC_REGISTRATION=false` so only an admin creates accounts.
  Note user accounts are in-memory only and reset on restart.
- Set `MONGODB_URI`; in-memory mode loses bookings on restart.
- Replace the seed data and `server/src/config/business.js` with the real
  business, services and rotas.
- Add confirmation emails/reminders if the business needs them — SlotDesk
  deliberately ships without messaging or payments.
