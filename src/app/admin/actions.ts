"use server";
import { createHash, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { apiKeys, blocks, damages, inspections, items, loans, settings, users, workOrderLines, workOrders, type WorkOrder, type WorkOrderLine } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { checksFor } from "@/lib/checks";
import { dayKey, isDay } from "@/lib/dates";
import { notifyGroup } from "@/lib/email";
import { lineAmount } from "@/lib/pricing";
import { BookingError, cancelLoan, issueLoan, reserve, returnLoan } from "@/server/booking";
import type { ActionState } from "@/components/action-form";

const str = (d: FormData, k: string) => String(d.get(k) ?? "").trim();
const euros = (d: FormData, k: string) => Math.round(Number(str(d, k).replace(",", ".")) * 100);
const done = (msg: string, ...paths: string[]): ActionState => { paths.forEach((p) => revalidatePath(p)); revalidatePath("/admin", "layout"); return { ok: msg }; };

async function guard<T>(fn: () => Promise<T>): Promise<T | ActionState> {
  try { return await fn(); } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues[0].message };
    if (String(e).includes("unique") || String((e as { code?: string }).code) === "23505") return { error: "Šifra, QR koda ali e-naslov je že v uporabi." };
    throw e;
  }
}

/* ---------- Items ---------- */
const itemSchema = z.object({
  type: z.enum(["bike", "event"]),
  name: z.string().min(1, "Vpišite naziv.").max(200),
  category: z.string().min(1, "Vpišite kategorijo.").max(100),
  size: z.string().max(60),
  code: z.string().min(1, "Vpišite šifro.").max(80),
  serial: z.string().max(120),
  pedals: z.string().max(120),
  pedalsCode: z.string().max(120),
  quantity: z.number().int().min(0, "Zaloga ne more biti negativna.").max(10000),
  qrCode: z.string().max(300),
  location: z.string().max(120),
  image: z.string().max(500).refine((v) => !v || v.startsWith("/") || v.startsWith("https://"), "Slika mora biti pot (/bikes/…) ali povezava HTTPS."),
  notes: z.string().max(4000),
});

function itemFromForm(d: FormData) {
  const type = str(d, "type") as "bike" | "event";
  return itemSchema.parse({
    type, name: str(d, "name"), category: str(d, "category"), size: str(d, "size"), code: str(d, "code"),
    serial: str(d, "serial"), pedals: str(d, "pedals"), pedalsCode: str(d, "pedalsCode"),
    quantity: type === "bike" ? 1 : Number(str(d, "quantity") || 0), qrCode: str(d, "qrCode"),
    location: str(d, "location") || "Proloco Kranj", image: str(d, "image"), notes: str(d, "notes"),
  });
}

export async function createItem(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const r = await guard(async () => {
    const v = itemFromForm(d);
    const [row] = await db.insert(items).values({ ...v, qrCode: v.qrCode || `PLC-${randomBytes(4).toString("hex").toUpperCase()}` }).returning({ id: items.id });
    return row.id;
  });
  if (typeof r !== "string") return r;
  revalidatePath("/admin", "layout");
  redirect(`/admin/artikli/${r}?shranjeno=1`);
}

export async function updateItem(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(d, "id");
  return (await guard(async () => {
    const v = itemFromForm(d);
    const [current] = await db.select().from(items).where(eq(items.id, id));
    if (!current) throw new BookingError("Artikel ne obstaja.");
    if (current.type !== v.type) {
      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(loans).where(eq(loans.itemId, id));
      if (n) throw new BookingError("Vrste artikla z zgodovino izposoj ni mogoče spremeniti.");
    }
    if (v.type === "event") {
      // Stock may not drop below what is already promised for any future day.
      const future = await db.select({ day: loans.startDay, end: loans.endDay, q: loans.quantity }).from(loans).where(and(eq(loans.itemId, id), inArray(loans.status, ["reserved", "out"])));
      const peak = Math.max(0, ...future.map((f) => future.filter((o) => o.day <= f.day && o.end >= f.day).reduce((n, o) => n + o.q, 0)));
      if (v.quantity < peak) throw new BookingError(`Zaloge ni mogoče znižati pod ${peak}, toliko kosov je že rezerviranih za isti dan.`);
    }
    await db.update(items).set({ ...v, qrCode: v.qrCode || null, updatedAt: new Date() }).where(eq(items.id, id));
    return done("Artikel je shranjen.", `/admin/artikli/${id}`);
  })) as ActionState;
}

export async function setItemActive(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(d, "id"), active = str(d, "active") === "1";
  await db.update(items).set({ active, unavailableReason: active ? "" : str(d, "reason"), updatedAt: new Date() }).where(eq(items.id, id));
  return done(active ? "Artikel je spet v ponudbi." : "Artikel je umaknjen iz ponudbe.", `/admin/artikli/${id}`);
}

export async function deleteItem(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(d, "id");
  const [out] = await db.select({ id: loans.id }).from(loans).where(and(eq(loans.itemId, id), eq(loans.status, "out"))).limit(1);
  if (out) return { error: "Artikel je na izposoji. Izbrišete ga lahko po vračilu." };
  const cancelled = await db.update(loans).set({ status: "cancelled" }).where(and(eq(loans.itemId, id), eq(loans.status, "reserved"))).returning({ groupId: loans.groupId });
  await db.update(items).set({ deletedAt: new Date(), active: false, updatedAt: new Date() }).where(eq(items.id, id));
  for (const g of new Set(cancelled.map((c) => c.groupId))) await notifyGroup(g, "cancelled");
  revalidatePath("/admin", "layout");
  redirect("/admin/artikli?pogled=izbrisani");
}

export async function restoreItem(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(d, "id");
  await db.update(items).set({ deletedAt: null, active: false, unavailableReason: "Obnovljen artikel, preverite podatke.", updatedAt: new Date() }).where(eq(items.id, id));
  return done("Artikel je obnovljen in umaknjen iz ponudbe, dokler ga ne vključite.", `/admin/artikli/${id}`);
}

export async function addBlock(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const itemId = str(d, "itemId"), startDay = str(d, "startDay"), endDay = str(d, "endDay");
  if (!isDay(startDay) || !isDay(endDay) || endDay < startDay) return { error: "Izberite veljaven termin." };
  if (endDay < dayKey()) return { error: "Termin je v preteklosti." };
  const [clash] = await db.select({ id: loans.id }).from(loans).where(and(eq(loans.itemId, itemId), inArray(loans.status, ["reserved", "out"]), sql`${loans.startDay} <= ${endDay} and ${loans.endDay} >= ${startDay}`)).limit(1);
  if (clash) return { error: "Termin se prekriva z rezervacijo. Najprej jo prestavite ali prekličite." };
  await db.insert(blocks).values({ itemId, startDay, endDay, reason: str(d, "reason") });
  return done("Termin je blokiran.", `/admin/artikli/${itemId}`);
}

export async function cancelBlock(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  await db.update(blocks).set({ cancelledAt: new Date() }).where(eq(blocks.id, str(d, "id")));
  return done("Blokada je odstranjena.", `/admin/artikli/${str(d, "itemId")}`);
}

/* ---------- Reservations ---------- */
export async function adminReserve(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const dealerId = str(d, "dealerId") || null;
  let company = str(d, "company"), contact = str(d, "contact"), phone = str(d, "phone"), email = str(d, "email");
  if (dealerId) {
    const [u] = await db.select().from(users).where(eq(users.id, dealerId));
    if (!u) return { error: "Trgovec ne obstaja." };
    company ||= u.company; contact ||= u.contact; phone ||= u.phone; email ||= u.email;
  }
  if (!company) return { error: "Izberite trgovca ali vpišite naziv stranke." };
  const lines = d.getAll("itemId").map(String).filter(Boolean).map((itemId) => ({ itemId, quantity: Math.max(1, Number(d.get(`q-${itemId}`) || 1)) }));
  const startDay = str(d, "startDay"), endDay = str(d, "endDay");
  if (!isDay(startDay) || !isDay(endDay)) return { error: "Izberite veljaven termin." };
  const r = await guard(() => reserve({ dealerId, lines, startDay, endDay, company, contact, phone, email, notes: str(d, "notes"), deliveryMode: (str(d, "deliveryMode") || "pickup") as "pickup", deliveryAddress: str(d, "deliveryAddress") }));
  if (typeof r !== "string") return r;
  await notifyGroup(r, "confirmed");
  revalidatePath("/admin", "layout");
  redirect(`/admin/rezervacije?skupina=${r}`);
}

export async function adminCancel(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  return (await guard(async () => {
    const g = await cancelLoan(str(d, "loanId"));
    await notifyGroup(g, "cancelled");
    return done("Rezervacija je preklicana.", `/admin/rezervacije/${str(d, "loanId")}`);
  })) as ActionState;
}

export async function issue(_: ActionState, d: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = str(d, "loanId");
  return (await guard(async () => {
    await issueLoan(id, str(d, "qr"), d.get("ack") === "on", admin.email);
    return done("Izdano. Artikel je na testu.", `/admin/rezervacije/${id}`);
  })) as ActionState;
}

export async function receive(_: ActionState, d: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = str(d, "loanId"), clean = str(d, "clean");
  if (!str(d, "receiverName") || !str(d, "findings")) return { error: "Vpišite prejemnika in ugotovitve pregleda. Če napak ni, to zapišite." };
  return (await guard(async () => {
    await returnLoan({ loanId: id, receiverName: str(d, "receiverName"), findings: str(d, "findings"), notes: str(d, "notes"), returnedClean: clean === "yes" ? true : clean === "no" ? false : null, chargeCleaning: d.get("chargeCleaning") === "on", receivedBy: admin.email });
    return done("Vračilo je evidentirano. Artikel čaka na servisni pregled.", `/admin/rezervacije/${id}`);
  })) as ActionState;
}

export async function setShipping(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(d, "loanId"), fee = euros(d, "fee");
  if (!Number.isFinite(fee) || fee < 0) return { error: "Vpišite znesek poštnine." };
  await db.update(loans).set({ shippingFeeCents: fee, shippingReference: str(d, "reference") }).where(and(eq(loans.id, id), eq(loans.deliveryMode, "post")));
  return done("Poštnina je vpisana.", `/admin/rezervacije/${id}`);
}

/* ---------- Service ---------- */
export async function saveInspection(_: ActionState, d: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const itemId = str(d, "itemId"), complete = str(d, "intent") === "complete", technician = str(d, "technician");
  if (!technician) return { error: "Vpišite ime serviserja." };
  const [item] = await db.select().from(items).where(eq(items.id, itemId));
  if (!item) return { error: "Artikel ne obstaja." };
  const valid = checksFor(item.type).map((c) => c.id) as string[];
  const checks = d.getAll("check").map(String).filter((c) => valid.includes(c));
  if (complete && checks.length !== valid.length) return { error: "Za sprostitev potrdite vse točke pregleda." };
  const newDamages = d.getAll("damageLocation").map((loc, i) => ({
    location: String(loc).trim(), description: String(d.getAll("damageDescription")[i] ?? "").trim(),
    severity: (String(d.getAll("damageSeverity")[i]) === "major" ? "major" : "cosmetic") as "major" | "cosmetic",
    photoIds: String(d.getAll("damagePhotos")[i] ?? "").split(",").filter(Boolean),
  })).filter((x) => x.location);
  const resolved = d.getAll("resolve").map(String);
  await db.transaction(async (tx) => {
    let [open] = await tx.select().from(inspections).where(and(eq(inspections.itemId, itemId), isNull(inspections.completedAt)));
    if (!open) [open] = await tx.insert(inspections).values({ itemId }).returning();
    for (const dmg of newDamages) await tx.insert(damages).values({ ...dmg, itemId, inspectionId: open.id, loanId: open.loanId, technicianName: technician });
    if (resolved.length) await tx.update(damages).set({ resolvedAt: new Date(), resolvedBy: technician }).where(and(eq(damages.itemId, itemId), inArray(damages.id, resolved)));
    await tx.update(inspections).set({ checks, notes: str(d, "notes"), technicianName: technician, inspector: admin.email, completedAt: complete ? new Date() : null }).where(eq(inspections.id, open.id));
    await tx.update(items).set({ condition: complete ? "ready" : "service", updatedAt: new Date() }).where(eq(items.id, itemId));
  });
  if (complete) { revalidatePath("/admin", "layout"); redirect("/admin/servis?sproscen=1"); }
  return done("Pregled je shranjen. Artikel ostaja na servisu.", `/admin/servis/${itemId}`);
}

export async function sendToService(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const itemId = str(d, "itemId");
  const [out] = await db.select({ id: loans.id }).from(loans).where(and(eq(loans.itemId, itemId), eq(loans.status, "out"))).limit(1);
  if (out) return { error: "Artikel je na izposoji." };
  const [open] = await db.select({ id: inspections.id }).from(inspections).where(and(eq(inspections.itemId, itemId), isNull(inspections.completedAt)));
  if (!open) await db.insert(inspections).values({ itemId });
  await db.update(items).set({ condition: "service", updatedAt: new Date() }).where(eq(items.id, itemId));
  revalidatePath("/admin", "layout");
  redirect(`/admin/servis/${itemId}`);
}

/* ---------- Work orders ---------- */
export async function saveWorkOrder(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const id = str(d, "id");
  const [order] = await db.select().from(workOrders).where(eq(workOrders.id, id));
  if (!order) return { error: "Delovni nalog ne obstaja." };
  const [loan] = await db.select().from(loans).where(eq(loans.id, order.loanId));
  const labels = d.getAll("label").map(String), kinds = d.getAll("kind").map(String), qtys = d.getAll("qty").map(String), prices = d.getAll("price").map(String);
  const lines = labels.map((label, i) => ({ label: label.trim(), kind: (["cleaning", "service", "parts", "other"].includes(kinds[i]) ? kinds[i] : "other") as WorkOrderLine["kind"], quantity: Number(qtys[i].replace(",", ".")) || 0, unitPriceCents: Math.round(Number(prices[i].replace(",", ".")) * 100) || 0 }))
    .filter((l) => l.label && l.quantity > 0);
  const cleaning = lines.filter((l) => l.kind === "cleaning");
  if (cleaning.length && (loan.returnedClean !== false || cleaning.length > 1 || cleaning[0].quantity !== 1 || cleaning[0].unitPriceCents !== loan.cleaningFeeLimitCents))
    return { error: `Čiščenje je mogoče zaračunati enkrat, samo za neočiščeno kolo in po dogovorjeni tarifi.` };
  const status = (["open", "in_progress", "completed"].includes(str(d, "status")) ? str(d, "status") : "open") as WorkOrder["status"];
  await db.transaction(async (tx) => {
    await tx.delete(workOrderLines).where(eq(workOrderLines.orderId, id));
    if (lines.length) await tx.insert(workOrderLines).values(lines.map((l) => ({ ...l, orderId: id, amountCents: lineAmount(l.quantity, l.unitPriceCents) })));
    await tx.update(workOrders).set({ status, serviceNotes: str(d, "serviceNotes"), updatedAt: new Date(), completedAt: status === "completed" ? new Date() : null }).where(eq(workOrders.id, id));
    await tx.update(loans).set({
      cleaningFeeCents: cleaning.reduce((n, l) => n + lineAmount(l.quantity, l.unitPriceCents), 0),
      serviceFeeCents: lines.filter((l) => l.kind !== "cleaning").reduce((n, l) => n + lineAmount(l.quantity, l.unitPriceCents), 0),
    }).where(eq(loans.id, order.loanId));
  });
  return done("Delovni nalog je shranjen.", `/admin/nalogi/${id}`);
}

/* ---------- Accounts ---------- */
const accountSchema = z.object({
  email: z.string().email("Vpišite veljaven e-naslov."),
  role: z.enum(["admin", "dealer"]),
  company: z.string().max(200), contact: z.string().max(200), phone: z.string().max(60), address: z.string().max(400),
});

export async function createAccount(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const password = str(d, "password");
  if (password.length < 10) return { error: "Začetno geslo naj ima vsaj 10 znakov." };
  return (await guard(async () => {
    const v = accountSchema.parse({ email: str(d, "email").toLowerCase(), role: str(d, "role") || "dealer", company: str(d, "company"), contact: str(d, "contact"), phone: str(d, "phone"), address: str(d, "address") });
    await db.insert(users).values({ ...v, passwordHash: await hashPassword(password) });
    return done(`Račun ${v.email} je odprt. Geslo posredujte trgovcu po telefonu ali osebno.`, "/admin/trgovci");
  })) as ActionState;
}

export async function updateAccount(_: ActionState, d: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = str(d, "id");
  return (await guard(async () => {
    const v = accountSchema.parse({ email: str(d, "email").toLowerCase(), role: str(d, "role") || "dealer", company: str(d, "company"), contact: str(d, "contact"), phone: str(d, "phone"), address: str(d, "address") });
    if (id === admin.id && v.role !== "admin") throw new BookingError("Sebi ne morete odvzeti skrbniških pravic.");
    const active = str(d, "active") !== "0";
    if (id === admin.id && !active) throw new BookingError("Svojega računa ne morete izklopiti.");
    const password = str(d, "password");
    if (password && password.length < 10) throw new BookingError("Novo geslo naj ima vsaj 10 znakov.");
    await db.update(users).set({
      ...v, active,
      ...(password ? { passwordHash: await hashPassword(password) } : {}),
      // A new password or deactivation signs the account out everywhere.
      ...(password || !active ? { sessionVersion: sql`${users.sessionVersion} + 1` } : {}),
    }).where(eq(users.id, id));
    return done(password ? "Shranjeno. Novo geslo velja takoj, stare prijave so odjavljene." : "Shranjeno.", "/admin/trgovci");
  })) as ActionState;
}

/* ---------- Settings ---------- */
export async function savePenalty(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  const cents = euros(d, "rate");
  if (!Number.isFinite(cents) || cents < 1) return { error: "Vpišite znesek, večji od 0 €." };
  await db.insert(settings).values({ id: "booking", penaltyRateCents: cents }).onConflictDoUpdate({ target: settings.id, set: { penaltyRateCents: cents, updatedAt: new Date() } });
  revalidatePath("/", "layout");
  return done("Tarifa je shranjena. Velja za nove rezervacije.", "/admin/nastavitve");
}

export async function createApiKey(_: ActionState, d: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const label = str(d, "label");
  if (!label) return { error: "Vpišite, komu je ključ namenjen." };
  const days = [30, 90, 365].includes(Number(str(d, "days"))) ? Number(str(d, "days")) : 365;
  const key = `plc_live_${randomBytes(32).toString("base64url")}`;
  await db.insert(apiKeys).values({ label, keyHash: createHash("sha256").update(key).digest("hex"), prefix: key.slice(0, 17), createdBy: admin.email, expiresAt: new Date(Date.now() + days * 86_400_000) });
  revalidatePath("/admin/nastavitve");
  return { ok: `Ključ (prikazan samo zdaj): ${key}` };
}

export async function revokeApiKey(_: ActionState, d: FormData): Promise<ActionState> {
  await requireAdmin();
  await db.update(apiKeys).set({ revokedAt: new Date() }).where(and(eq(apiKeys.id, str(d, "id")), isNull(apiKeys.revokedAt)));
  return done("Ključ je preklican.", "/admin/nastavitve");
}
