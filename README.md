# Proloco test bikes

Booking portal for SCOTT test bikes and event gear, built for the SKM dealer network of Proloco Trade d.o.o. The interface is in Slovenian.

It replaces the AI-generated preview (ChatGPT Sites, version 26). It is a rebuild with the same behaviour, not a port of the old code.

## What it does

**Dealers** (`/`, `/oprema`, `/rezervacije`)
- Browse test bikes and event gear (tents, flags, banners). Each card has a 14-day availability strip.
- Pick a pickup day and a last day, then add bikes and gear quantities to a selection.
- The info button opens the details: code, serial number, pedals, pedal code, and a month calendar.
- Confirm the booking with shop details and a delivery mode (pickup in Kranj, own transport, or Pošta Slovenije), and accept the terms.
- See open bookings and history with costs, the damage the dealer acknowledged at hand-over, and the work order. Cancel open bookings.

**Proloco staff** (`/admin`)
- **Danes**: today's pickups, returns due today, late returns, and the next 7 days.
- **Rezervacije**: the fleet × 21 days timeline, filtered lists, and new bookings for dealers or walk-in customers.
- **Hand-over**: scan the item's QR code with the phone camera (or type it), and the dealer acknowledges the recorded damage. A snapshot of that damage is saved on the booking.
- **Return**: record who returned it, the findings, and whether the bike was cleaned. This opens a work order and an inspection automatically. Late fees are calculated.
- **Servis**: a 6-point checklist plus damage records with photos. The item goes back on offer only after every check is ticked.
- **Delovni nalogi**: line items for service, parts, cleaning and other. The totals flow into the booking's costs.
- **Artikli**: create, edit, withdraw from offer, block dates, delete and restore items.
- **Računi**: dealer and staff accounts, password reset, deactivation.
- **QR nalepke**: print-ready labels.
- **Nastavitve**: late-fee tariff, e-mail status and log, and API keys for the availability API.

**Rules carried over from the preview**
- Whole-day bookings with both days included, in the Ljubljana time zone.
- The first 3 days are free, then 20 € per bike per day.
- 30 € if a bike comes back dirty.
- Late fee per piece per started day, set by an admin. No bookings are possible until it is set.
- The terms are copied onto each booking when it is made.
- Overdue bikes stay blocked until they are returned.
- Concurrent bookings are serialised with row locks: `scripts/race-check.ts` fires 8 parallel bookings for the same bike and exactly 1 succeeds.

## Stack

Next.js 16 (App Router, server actions), React 19 and TypeScript. Data lives in Postgres through Drizzle ORM. Damage photos go to Vercel Blob (private). E-mail goes through Resend (optional), with Vercel Cron sending the daily reminders. Fonts are self-hosted from Fontsource. Sign-in is e-mail and password: scrypt hashes and a signed session cookie.

## Deploy on Vercel

1. Import this repository in Vercel.
2. **Storage → Neon (Postgres)**: create a database and connect it to the project. This sets `DATABASE_URL`.
3. **Storage → Blob**: create a store and connect it. This sets `BLOB_READ_WRITE_TOKEN`.
4. **Settings → Environment Variables**:
   - `AUTH_SECRET`: at least 32 random characters (`openssl rand -base64 32`).
   - `CRON_SECRET`: any random string.
   - `APP_URL`: the production URL, used in e-mails.
   - Optional: `RESEND_API_KEY`, `EMAIL_FROM` (a sender on a domain verified in Resend), `ADMIN_NOTIFY_EMAIL`.
5. Deploy. The build runs the database migrations (`scripts/migrate.ts`) and the seed before `next build`.
6. Create the first administrator and load the catalog. Either set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before the first deploy (the build runs `scripts/seed.ts`, which does nothing once they exist; remove `ADMIN_PASSWORD` afterwards), or run it once from a machine that has the Neon connection string:

   ```bash
   DATABASE_URL="postgres://…" ADMIN_EMAIL="you@prolocotrade.si" ADMIN_PASSWORD="…" npm run db:seed
   ```

7. Sign in at `/prijava`. In **Nastavitve**, set the late-fee tariff. In **Računi**, open accounts for dealers.

**Plan note.** Vercel's Hobby plan is for personal, non-commercial use only. A portal run for Proloco Trade is commercial use, so it needs the Pro plan. Hobby does not pause sites for inactivity. It pauses them when they go over the usage limits.

## Seed data

`npm run db:seed` loads:
- the 22 event-gear items from the original stock sheet (`data/event-gear.json`), with photos;
- 14 sample bikes built from SCOTT model numbers and photos in the hand-over package.

The sample bikes are marked "Vzorčni vnos" and have **no serial numbers or pedals**: the real fleet was in the old live database, which was not in the hand-over package. Edit or replace them in **Artikli**.

`npm run db:seed -- --demo` adds a demo dealer and sample bookings, for local testing only.

## Local development

```bash
npm install
cp .env.example .env.local   # point DATABASE_URL at a local Postgres
npm run db:migrate
npm run db:seed -- --demo
npm run dev
```

Without `BLOB_READ_WRITE_TOKEN`, photos are stored in `.data/uploads`.

```bash
npm test                                               # booking and pricing rules
npx tsx --conditions=react-server scripts/race-check.ts   # concurrency check against the database
```

## Not carried over

- Sign-in with ChatGPT. It is replaced by the app's own accounts, which Proloco opens for dealers.
- The one-off promo-material import job, which expired on 21. 10. 2026, and the CSV inventory import endpoint.
- Live data from the old portal: bookings, settings and photos. They need a separate export from that environment.
