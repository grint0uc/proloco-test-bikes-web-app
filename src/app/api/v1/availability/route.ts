import { createHash } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys } from "@/db/schema";
import { availableQuantity } from "@/lib/availability";
import { addDays, dayCount, dayKey, dayRange, isDay, TIME_ZONE } from "@/lib/dates";
import { catalogData } from "@/server/booking";

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "60" } : {}) } });

/** Read-only daily bike availability for dealers' own systems. Bearer API key, 60 requests per minute. */
export async function GET(request: Request) {
  const key = request.headers.get("authorization")?.match(/^Bearer (plc_live_[A-Za-z0-9_-]{43})$/)?.[1];
  if (!key) return reply({ error: "Pošljite API ključ v glavi Authorization: Bearer <ključ>." }, 401);
  const hash = createHash("sha256").update(key).digest("hex");
  const now = Date.now(), minute = Math.floor(now / 60_000) * 60_000;
  const [row] = await db.update(apiKeys).set({
    lastUsedAt: new Date(now), windowStart: minute,
    requestCount: sql`case when ${apiKeys.windowStart} = ${minute} then ${apiKeys.requestCount} + 1 else 1 end`,
  }).where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt), gt(apiKeys.expiresAt, new Date(now)), sql`(${apiKeys.windowStart} <> ${minute} or ${apiKeys.requestCount} < 60)`)).returning({ id: apiKeys.id });
  if (!row) {
    const [known] = await db.select({ id: apiKeys.id }).from(apiKeys).where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt), gt(apiKeys.expiresAt, new Date(now))));
    return known ? reply({ error: "Omejitev je 60 zahtev na minuto." }, 429) : reply({ error: "API ključ je neveljaven, preklican ali potekel." }, 401);
  }
  const url = new URL(request.url);
  const from = url.searchParams.get("from") || dayKey();
  const to = url.searchParams.get("to") || (isDay(from) ? addDays(from, 30) : "");
  if (!isDay(from) || !isDay(to) || to < from || dayCount(from, to) > 93) return reply({ error: "Parametra from in to (YYYY-MM-DD), največ 93 dni, oba dneva vključena." }, 400);
  const data = await catalogData(from);
  const bikes = data.items.filter((i) => i.type === "bike");
  return reply({
    version: 1, timeZone: TIME_ZONE, generatedAt: new Date(now).toISOString(), from, to,
    items: bikes.map((i) => ({
      id: i.id, name: i.name, size: i.size, code: i.code, active: i.active, readyForIssue: i.condition === "ready",
      availableForWholePeriod: availableQuantity(i, data.occupancy, data.blocks, from, to) > 0,
      days: dayRange(from, to).map((date) => ({ date, available: availableQuantity(i, data.occupancy, data.blocks, date, date) > 0 })),
    })),
  });
}
