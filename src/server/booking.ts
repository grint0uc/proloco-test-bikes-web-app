import "server-only";
import { and, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { db, type Tx } from "@/db";
import { blocks, damages, inspections, items, loans, settings, workOrderLines, workOrders, type Item } from "@/db/schema";
import { availableQuantity, occupancyOf, type Occupancy } from "@/lib/availability";
import { dayCount, dayKey } from "@/lib/dates";
import { period } from "@/lib/format";
import { CLEANING_FEE_CENTS, FREE_TEST_DAYS, RENTAL_RATE_CENTS, lateDays, rentalQuote } from "@/lib/pricing";

export class BookingError extends Error {}

export async function penaltyRate() {
  const [row] = await db.select().from(settings).where(eq(settings.id, "booking"));
  return row?.penaltyRateCents ?? 0;
}

/** Loans that can still occupy an item on or after `from`. */
function activeLoansFilter(from: string) {
  return and(
    inArray(loans.status, ["reserved", "out", "returned"]),
    or(gte(loans.endDay, from), eq(loans.status, "out"), gte(loans.returnedDay, from)),
  );
}

/** Everything the catalog needs to compute availability client-side, without customer data. */
export async function catalogData(from = dayKey()) {
  const today = dayKey();
  const [itemRows, loanRows, blockRows] = await Promise.all([
    db.select().from(items).where(isNull(items.deletedAt)).orderBy(items.name, items.size),
    db.select({ itemId: loans.itemId, startDay: loans.startDay, endDay: loans.endDay, quantity: loans.quantity, status: loans.status, returnedDay: loans.returnedDay }).from(loans).where(activeLoansFilter(from)),
    db.select({ itemId: blocks.itemId, startDay: blocks.startDay, endDay: blocks.endDay }).from(blocks).where(and(isNull(blocks.cancelledAt), gte(blocks.endDay, from))),
  ]);
  const occupancy = loanRows.map((l) => occupancyOf(l, today)).filter((o): o is Occupancy => !!o);
  return { items: itemRows, occupancy, blocks: blockRows, today };
}

export type ReserveLine = { itemId: string; quantity: number; startDay: string; endDay: string };
type ReserveInput = {
  dealerId: string | null;
  /** Each line carries its own dates; the same item may appear on several lines that do not overlap. */
  lines: ReserveLine[];
  company: string; contact: string; phone: string; email: string; notes: string;
  deliveryMode: "pickup" | "post" | "self"; deliveryAddress: string;
  expectedPenaltyRateCents?: number;
};

export async function reserve(input: ReserveInput) {
  const today = dayKey();
  if (!input.lines.length) throw new BookingError("Izberite vsaj en artikel.");
  for (const l of input.lines) {
    if (l.startDay < today) throw new BookingError("Prevzem ne more biti v preteklosti.");
    if (l.endDay < l.startDay) throw new BookingError("Zadnji dan mora biti isti ali poznejši od dneva prevzema.");
    if (dayCount(l.startDay, l.endDay) > 60) throw new BookingError("Rezervacija lahko traja največ 60 dni.");
  }
  if (input.deliveryMode === "post" && input.deliveryAddress.trim().length < 10) throw new BookingError("Za pošiljanje vpišite ulico, poštno številko in kraj.");
  const rate = await penaltyRate();
  if (!rate) throw new BookingError("Skrbnik še ni nastavil tarife za zamude. Rezervacija trenutno ni mogoča.");
  if (input.expectedPenaltyRateCents !== undefined && input.expectedPenaltyRateCents !== rate) throw new BookingError("Tarifa za zamude se je spremenila. Osvežite stran in ponovno potrdite pogoje.");
  const ids = [...new Set(input.lines.map((l) => l.itemId))];
  const from = input.lines.reduce((min, l) => (l.startDay < min ? l.startDay : min), input.lines[0].startDay);

  const groupId = crypto.randomUUID();
  await db.transaction(async (tx) => {
    // Row locks serialise concurrent bookings of the same items.
    const locked = await tx.select().from(items).where(inArray(items.id, ids)).for("update");
    if (locked.length !== ids.length) throw new BookingError("Artikel ni več v ponudbi. Osvežite stran.");
    const occupancy = await occupancyFor(tx, ids, from, today);
    const blockRows = await tx.select({ itemId: blocks.itemId, startDay: blocks.startDay, endDay: blocks.endDay }).from(blocks).where(and(inArray(blocks.itemId, ids), isNull(blocks.cancelledAt)));
    for (const line of input.lines) {
      const item = locked.find((i) => i.id === line.itemId)!;
      const bike = item.type === "bike";
      const quantity = bike ? 1 : line.quantity;
      const label = bike && item.size ? `${item.name}, ${item.size}` : item.name;
      if (!Number.isInteger(quantity) || quantity < 1) throw new BookingError(`Količina za ${label} ni veljavna.`);
      const free = availableQuantity(item, occupancy, blockRows, line.startDay, line.endDay);
      const when = period(line.startDay, line.endDay);
      if (free < quantity) throw new BookingError(free ? `${label}: ${when} je prostih le ${free}.` : `${label}: ${when} ni na voljo.`);
      // Later lines of the same booking see this one as taken.
      occupancy.push({ itemId: item.id, startDay: line.startDay, endDay: line.endDay, quantity });
      const days = dayCount(line.startDay, line.endDay);
      await tx.insert(loans).values({
        groupId, itemId: item.id, quantity, dealerId: input.dealerId,
        company: input.company, contact: input.contact, phone: input.phone, email: input.email, notes: input.notes,
        startDay: line.startDay, endDay: line.endDay, status: "reserved",
        deliveryMode: input.deliveryMode, deliveryAddress: input.deliveryMode === "pickup" ? "" : input.deliveryAddress,
        shippingFeeCents: input.deliveryMode === "post" ? null : 0,
        rentalFeeCents: bike ? rentalQuote(days).cents : 0,
        rentalFreeDays: bike ? FREE_TEST_DAYS : 0,
        rentalRateCents: bike ? RENTAL_RATE_CENTS : 0,
        cleaningFeeLimitCents: bike ? CLEANING_FEE_CENTS : 0,
        penaltyRateCents: rate,
        termsAcceptedAt: new Date(),
      });
    }
  });
  return groupId;
}

async function occupancyFor(tx: Tx, itemIds: string[], from: string, today: string, excludeLoanId?: string) {
  const rows = await tx.select().from(loans).where(and(inArray(loans.itemId, itemIds), activeLoansFilter(from)));
  return rows.filter((l) => l.id !== excludeLoanId).map((l) => occupancyOf(l, today)).filter((o): o is Occupancy => !!o);
}

export async function cancelLoan(loanId: string, dealerId?: string) {
  const where = dealerId ? and(eq(loans.id, loanId), eq(loans.dealerId, dealerId), eq(loans.status, "reserved")) : and(eq(loans.id, loanId), eq(loans.status, "reserved"));
  const [row] = await db.update(loans).set({ status: "cancelled" }).where(where).returning({ groupId: loans.groupId });
  if (!row) throw new BookingError("Prekličete lahko samo odprto rezervacijo.");
  return row.groupId;
}

export function unresolvedDamages(itemId: string) {
  return db.select().from(damages).where(and(eq(damages.itemId, itemId), isNull(damages.resolvedAt))).orderBy(damages.createdAt);
}

/** Hand-over: the scanned QR must match the item and the dealer must have seen the recorded damage. */
export async function issueLoan(loanId: string, scanned: string, acknowledged: boolean, issuedBy: string) {
  if (!acknowledged) throw new BookingError("Pred izdajo potrdite, da je prevzemnik videl evidentirane poškodbe.");
  const today = dayKey();
  await db.transaction(async (tx) => {
    const [loan] = await tx.select().from(loans).where(eq(loans.id, loanId)).for("update");
    if (!loan || loan.status !== "reserved") throw new BookingError("Izdati je mogoče samo odprto rezervacijo.");
    if (loan.startDay > today) throw new BookingError("Termin se še ni začel. Izdaja je mogoča od dneva prevzema.");
    if (loan.endDay < today) throw new BookingError("Termin je že potekel. Rezervacijo prekličite ali ustvarite novo.");
    const [item] = await tx.select().from(items).where(eq(items.id, loan.itemId)).for("update");
    if (!item.qrCode) throw new BookingError("Artikel nima QR kode. Dodajte jo v urejanju artikla.");
    if (item.qrCode.trim() !== scanned.trim()) throw new BookingError("QR koda ne pripada temu artiklu. Skenirajte nalepko na izbranem artiklu.");
    if (!item.active || item.deletedAt) throw new BookingError("Artikel je izključen iz ponudbe.");
    if (item.condition !== "ready") throw new BookingError("Artikel čaka na pregled. Najprej zaključite servisni pregled.");
    const out = await tx.select({ q: sql<number>`coalesce(sum(${loans.quantity}),0)::int` }).from(loans).where(and(eq(loans.itemId, item.id), eq(loans.status, "out")));
    const stock = item.type === "bike" ? 1 : item.quantity;
    if (out[0].q + loan.quantity > stock) throw new BookingError("Artikel je še na izposoji pri drugem trgovcu.");
    const open = await tx.select({ id: damages.id, location: damages.location, description: damages.description, severity: damages.severity, photoIds: damages.photoIds }).from(damages).where(and(eq(damages.itemId, item.id), isNull(damages.resolvedAt)));
    await tx.update(loans).set({ status: "out", issuedAt: new Date(), issuedBy, damageSnapshot: { acknowledgedAt: new Date().toISOString(), damages: open } }).where(eq(loans.id, loan.id));
  });
}

type ReturnInput = { loanId: string; receiverName: string; findings: string; notes: string; returnedClean: boolean | null; chargeCleaning: boolean; receivedBy: string };

/** Return: closes the loan, opens a work order and an inspection, and puts the item into service. */
export async function returnLoan(input: ReturnInput) {
  const today = dayKey();
  await db.transaction(async (tx) => {
    const [loan] = await tx.select().from(loans).where(eq(loans.id, input.loanId)).for("update");
    if (!loan || loan.status !== "out") throw new BookingError("Vrniti je mogoče samo artikel, ki je na izposoji.");
    if (loan.cleaningFeeLimitCents > 0 && input.returnedClean === null) throw new BookingError("Označite, ali je kolo vrnjeno očiščeno.");
    const cleaning = input.chargeCleaning && input.returnedClean === false ? loan.cleaningFeeLimitCents : 0;
    const penalty = lateDays({ status: "out", endDay: loan.endDay }, today) * loan.penaltyRateCents * loan.quantity;
    await tx.update(loans).set({ status: "returned", returnedAt: new Date(), returnedDay: today, returnNotes: input.notes, returnedClean: input.returnedClean, penaltyCents: penalty, cleaningFeeCents: cleaning }).where(eq(loans.id, loan.id));
    const orderId = crypto.randomUUID();
    await tx.insert(workOrders).values({ id: orderId, number: `DN-${today.slice(0, 4)}-${orderId.slice(0, 6).toUpperCase()}`, loanId: loan.id, itemId: loan.itemId, receiverName: input.receiverName, receivedBy: input.receivedBy, findings: input.findings });
    if (cleaning) await tx.insert(workOrderLines).values({ orderId, kind: "cleaning", label: "Čiščenje neočiščenega kolesa", quantity: 1, unitPriceCents: cleaning, amountCents: cleaning });
    const [open] = await tx.select({ id: inspections.id }).from(inspections).where(and(eq(inspections.itemId, loan.itemId), isNull(inspections.completedAt)));
    if (!open) await tx.insert(inspections).values({ itemId: loan.itemId, loanId: loan.id });
    await tx.update(items).set({ condition: "service", updatedAt: new Date() }).where(eq(items.id, loan.itemId));
  });
}

export type CatalogItem = Pick<Item, "id" | "type" | "name" | "category" | "size" | "code" | "serial" | "pedals" | "pedalsCode" | "quantity" | "active" | "unavailableReason" | "image" | "condition">;
export const toCatalogItem = (i: Item): CatalogItem => ({ id: i.id, type: i.type, name: i.name, category: i.category, size: i.size, code: i.code, serial: i.serial, pedals: i.pedals, pedalsCode: i.pedalsCode, quantity: i.quantity, active: i.active, unavailableReason: i.unavailableReason, image: i.image, condition: i.condition });
