import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { loans } from "@/db/schema";
import { addDays, dayKey } from "@/lib/dates";
import { notifyGroup } from "@/lib/email";

/** Daily Vercel Cron: reminder e-mail for reservations that start tomorrow. */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorized", { status: 401 });
  const tomorrow = addDays(dayKey(), 1);
  const due = await db.selectDistinct({ groupId: loans.groupId }).from(loans).where(and(eq(loans.status, "reserved"), eq(loans.startDay, tomorrow), isNull(loans.reminderSentAt)));
  for (const { groupId } of due) await notifyGroup(groupId, "reminder", tomorrow);
  return Response.json({ ok: true, reminders: due.length });
}
