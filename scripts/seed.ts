/**
 * npm run db:seed            creates the first administrator (ADMIN_EMAIL / ADMIN_PASSWORD)
 *                            and the catalog if the items table is empty.
 * npm run db:seed -- --demo  also adds a demo dealer, a late-return tariff and sample bookings
 *                            (local testing only).
 */
import { readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql as dsql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { hashPassword } from "../src/lib/password";
import { addDays, dayKey } from "../src/lib/dates";
import { CLEANING_FEE_CENTS, FREE_TEST_DAYS, RENTAL_RATE_CENTS, rentalQuote } from "../src/lib/pricing";

const url = process.env.DATABASE_URL;
if (!url) { console.log("DATABASE_URL not set, skipping seed"); process.exit(0); }
const client = postgres(url, { max: 1 });
const db = drizzle(client, { schema });
const demo = process.argv.includes("--demo");
const { users, items, loans, settings } = schema;

// Sample fleet built from the SCOTT model numbers and photos in the hand-over package.
// Serial numbers and pedals are intentionally empty: fill them in from the real bikes.
const BIKES: [string, string, string, string, string][] = [
  ["Spark RC World Cup EVO", "XC", "M", "SPARK-RC-EVO-M", "/bikes/spark-rc-evo.webp"],
  ["Spark RC Team", "XC", "L", "SPARK-RC-TEAM-L", "/bikes/spark-rc-team.webp"],
  ["Spark DC 30", "XC", "M", "427558-M", "/bikes/spark-dc-30.webp"],
  ["Patron 920", "E-MTB", "L", "425698-L", "/bikes/patron-920.webp"],
  ["Patron ST 900 RC", "E-MTB", "M", "423550-M", "/bikes/patron-st-900-rc.webp"],
  ["Voltage 920", "E-MTB", "L", "425591-L", "/bikes/voltage-920.webp"],
  ["Ransom 920", "Enduro", "L", "293026-L", "/bikes/ransom-920.webp"],
  ["Gambler 10", "Downhill", "M", "425582-M", "/bikes/gambler-10.webp"],
  ["Addict 30", "Cestno", "54", "425356-54", "/bikes/addict-30.webp"],
  ["Addict RC 30", "Cestno", "56", "423283-56", "/bikes/addict-rc-30.webp"],
  ["Speedster 20", "Cestno", "56", "423304-56", "/bikes/speedster-20.webp"],
  ["Addict Gravel 30", "Gravel", "54", "427615-54", "/bikes/addict-gravel-30.webp"],
  ["Solace Gravel eRIDE 30", "Gravel", "M", "293368-M", "/bikes/solace-gravel-eride-30.webp"],
  ["Solace Gravel 10", "Gravel", "L", "425495-L", "/bikes/solace-gravel-10.webp"],
];

async function main() {
  const email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    await db.insert(users).values({ email, role: "admin", passwordHash: await hashPassword(password), company: "Proloco Trade", contact: "Skrbnik" }).onConflictDoNothing();
    console.log(`Administrator: ${email}`);
  } else console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set, no administrator created");

  const [{ n }] = await db.select({ n: dsql<number>`count(*)::int` }).from(items);
  if (n === 0) {
    const gear = JSON.parse(readFileSync("data/event-gear.json", "utf8")) as { items: { code: string; name: string; category: string; size: string; quantity: number; image: string }[] };
    const photos = new Map((JSON.parse(readFileSync("data/event-photos.json", "utf8")) as { code: string; path: string }[]).map((p) => [p.code, p.path]));
    await db.insert(items).values([
      ...BIKES.map(([name, category, size, code, image]) => ({ type: "bike" as const, name, category, size, code, image, qrCode: `PLC-${code}`, notes: "Vzorčni vnos. Preverite šifro, serijsko številko in pedala." })),
      ...gear.items.map((g) => ({ type: "event" as const, name: g.name, category: g.category, size: g.size === "—" ? "" : g.size, code: g.code, quantity: g.quantity, image: g.image || photos.get(g.code) || "", qrCode: `PLC-${g.code}` })),
    ]);
    console.log(`Catalog: ${BIKES.length} bikes, ${gear.items.length} event items`);
  } else console.log("Items already present, catalog not touched");

  if (demo) {
    await db.insert(settings).values({ id: "booking", penaltyRateCents: 2000 }).onConflictDoNothing();
    const [dealer] = await db.insert(users).values({ email: "trgovec@proloco.local", role: "dealer", passwordHash: await hashPassword("Trgovec-2026"), company: "Kolesarna Bled", contact: "Maja Kovač", phone: "041 555 210", address: "Ljubljanska cesta 1, 4260 Bled" }).onConflictDoNothing().returning();
    if (dealer) {
      const all = await db.select().from(items);
      const today = dayKey();
      const find = (code: string) => all.find((i) => i.code === code)!;
      const base = { company: dealer.company, contact: dealer.contact, phone: dealer.phone, email: dealer.email, dealerId: dealer.id, penaltyRateCents: 2000, termsAcceptedAt: new Date() };
      const bike = (days: number) => ({ rentalFeeCents: rentalQuote(days).cents, rentalFreeDays: FREE_TEST_DAYS, rentalRateCents: RENTAL_RATE_CENTS, cleaningFeeLimitCents: CLEANING_FEE_CENTS });
      const g1 = crypto.randomUUID(), g2 = crypto.randomUUID(), g3 = crypto.randomUUID();
      await db.insert(loans).values([
        { ...base, ...bike(4), groupId: g1, itemId: find("425698-L").id, startDay: addDays(today, 2), endDay: addDays(today, 5) },
        { ...base, ...bike(4), groupId: g1, itemId: find("427558-M").id, startDay: addDays(today, 2), endDay: addDays(today, 5) },
        { ...base, groupId: g1, itemId: find("PROMO-006").id, quantity: 4, startDay: addDays(today, 2), endDay: addDays(today, 5) },
        { ...base, ...bike(3), groupId: g2, itemId: find("293026-L").id, startDay: addDays(today, -3), endDay: addDays(today, -1), status: "out", issuedAt: new Date(), issuedBy: "admin@proloco.local", damageSnapshot: { acknowledgedAt: new Date().toISOString(), damages: [] } },
        { ...base, ...bike(2), groupId: g3, company: "Bike Shop Celje", contact: "Peter Zupan", phone: "031 222 333", email: "info@bikeshop.example", dealerId: null, itemId: find("SPARK-RC-EVO-M").id, startDay: today, endDay: addDays(today, 1) },
      ]);
      console.log("Demo dealer: trgovec@proloco.local / Trgovec-2026, sample bookings added");
    }
  }
  await client.end();
}

main().catch(async (e) => { console.error(e); await client.end(); process.exit(1); });
