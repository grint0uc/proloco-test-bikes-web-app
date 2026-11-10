/**
 * Concurrency check against a real database: fires 8 simultaneous reservations
 * for the same free bike and the same day. Exactly one may succeed.
 * Run: npx tsx --conditions=react-server scripts/race-check.ts
 */
import { and, eq } from "drizzle-orm";
import { db, sql } from "../src/db";
import { items, loans } from "../src/db/schema";
import { addDays, dayKey } from "../src/lib/dates";
import { reserve } from "../src/server/booking";

const [bike] = await db.select().from(items).where(and(eq(items.type, "bike"), eq(items.code, "425582-M")));
const day = addDays(dayKey(), 20);
const results = await Promise.allSettled(Array.from({ length: 8 }, (_, i) => reserve({
  dealerId: null, lines: [{ itemId: bike.id, quantity: 1 }], startDay: day, endDay: day,
  company: `Race ${i}`, contact: "", phone: "", email: "", notes: "", deliveryMode: "pickup", deliveryAddress: "",
})));
const ok = results.filter((r) => r.status === "fulfilled").length;
const rows = await db.select().from(loans).where(and(eq(loans.itemId, bike.id), eq(loans.startDay, day)));
console.log(`succeeded: ${ok}, rows: ${rows.length}`);
await db.delete(loans).where(and(eq(loans.itemId, bike.id), eq(loans.startDay, day)));
await sql.end();
process.exit(ok === 1 && rows.length === 1 ? 0 : 1);
