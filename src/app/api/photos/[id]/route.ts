import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { loans, photos } from "@/db/schema";
import { currentUser } from "@/lib/auth";
import { readPhoto } from "@/lib/storage";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const user = await currentUser();
  if (!user) return new Response(null, { status: 401 });
  if (user.role !== "admin") {
    // Dealers see only photos they acknowledged at hand-over.
    const [allowed] = await db.select({ id: loans.id }).from(loans)
      .where(and(eq(loans.dealerId, user.id), sql`${loans.damageSnapshot}::text like ${`%${id}%`}`)).limit(1);
    if (!allowed) return new Response(null, { status: 403 });
  }
  const [photo] = await db.select().from(photos).where(eq(photos.id, id));
  if (!photo) return new Response(null, { status: 404 });
  const body = await readPhoto(photo.pathname);
  if (!body) return new Response(null, { status: 404 });
  return new Response(body as BodyInit, { headers: { "Content-Type": photo.contentType, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}
