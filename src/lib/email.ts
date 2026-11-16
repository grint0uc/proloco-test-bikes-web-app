import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { emailLog, items, loans } from "@/db/schema";
import { money, period, pieces } from "./format";
import { DAMAGE_NOTICE } from "./pricing";

type Kind = "confirmed" | "cancelled" | "reminder";
const TITLES: Record<Kind, string> = {
  confirmed: "Potrditev rezervacije",
  cancelled: "Preklic rezervacije",
  reminder: "Opomnik: jutri prevzem testnih koles",
};
const DELIVERY: Record<string, string> = { pickup: "Osebni prevzem v Kranju", post: "Pošta Slovenije", self: "Lasten prevoz" };

export const emailConfigured = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

async function send(to: string, subject: string, text: string) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`);
}

/** Sends one e-mail per audience for a reservation group. Failures are logged, never thrown. */
export async function notifyGroup(groupId: string, kind: Kind, startDay?: string) {
  const all = await db.select({ loan: loans, item: items }).from(loans).innerJoin(items, eq(items.id, loans.itemId)).where(eq(loans.groupId, groupId));
  const rows = all
    .filter((r) => (kind === "cancelled" ? r.loan.status === "cancelled" : r.loan.status === "reserved" || kind === "confirmed"))
    .filter((r) => !startDay || r.loan.startDay === startDay)
    .sort((a, b) => a.loan.startDay.localeCompare(b.loan.startDay));
  if (!rows.length) return;
  const first = rows[0].loan;
  const from = first.startDay;
  const to = rows.reduce((max, r) => (r.loan.endDay > max ? r.loan.endDay : max), first.endDay);
  const lines = rows.map(({ loan, item }) => `• ${item.name}${item.size ? `, ${item.size}` : ""} (${item.code})${item.type === "event" ? `, ${pieces(loan.quantity)}` : ""}: ${period(loan.startDay, loan.endDay)}`);
  const title = TITLES[kind];
  const body = [
    `${title}`,
    "",
    "Termini veljajo s prvim in zadnjim dnem vred.",
    `Trgovina: ${first.company}${first.contact ? `, ${first.contact}` : ""}`,
    `Prevzem: ${DELIVERY[first.deliveryMode]}`,
    ...(first.deliveryAddress ? [`Naslov dostave: ${first.deliveryAddress}`] : []),
    "",
    ...lines,
    "",
    ...(kind === "cancelled"
      ? ["Rezervacija je preklicana, termin je sproščen."]
      : [
          `Izposoja za rezervirane dni: ${money(rows.reduce((n, r) => n + r.loan.rentalFeeCents, 0))} z DDV.`,
          `Vračilo do konca zadnjega dne. Zamuda: ${money(first.penaltyRateCents)} za kos in vsak začeti dan.`,
          `Kolo vrnite očiščeno, sicer se lahko zaračuna ${money(first.cleaningFeeLimitCents)}.`,
          DAMAGE_NOTICE,
        ]),
    "",
    `${process.env.APP_URL ?? ""}/rezervacije`,
    "Proloco Trade d.o.o., Cesta na Rupo 49, 4000 Kranj",
  ].join("\n");
  const subject = `${title}: ${period(from, to)}`;
  const recipients = [first.email, process.env.ADMIN_NOTIFY_EMAIL].filter((v): v is string => !!v);
  for (const recipient of recipients) {
    let status: "sent" | "failed" | "skipped" = "skipped", error = "";
    if (emailConfigured()) {
      try { await send(recipient, subject, body); status = "sent"; } catch (e) { status = "failed"; error = String((e as Error).message); }
    }
    await db.insert(emailLog).values({ groupId, kind, recipient, subject, status, error });
  }
  if (kind === "reminder") await db.update(loans).set({ reminderSentAt: new Date() }).where(inArray(loans.id, rows.map((r) => r.loan.id)));
}
