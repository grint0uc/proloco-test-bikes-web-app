import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, ne } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { items, loans, workOrders } from "@/db/schema";
import { dayKey, dayCount } from "@/lib/dates";
import { dateTime, days, money, period, pieces } from "@/lib/format";
import { unresolvedDamages } from "@/server/booking";
import { adminCancel, issue, receive, setShipping } from "@/app/admin/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Costs, LoanStatus, SnapshotNote } from "@/components/loan-parts";
import { DamageList } from "@/components/damage-list";
import { QrInput } from "@/components/qr-input";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Rezervacija" };

const DELIVERY = { pickup: "Osebni prevzem v Kranju", post: "Pošta Slovenije", self: "Lasten prevoz" } as const;

export default async function LoanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db.select({ loan: loans, item: items }).from(loans).innerJoin(items, eq(items.id, loans.itemId)).where(eq(loans.id, id));
  if (!row) notFound();
  const { loan, item } = row;
  const today = dayKey();
  const [open, siblings, [order]] = await Promise.all([
    unresolvedDamages(item.id),
    db.select({ loan: loans, item: items }).from(loans).innerJoin(items, eq(items.id, loans.itemId)).where(and(eq(loans.groupId, loan.groupId), ne(loans.id, loan.id))),
    db.select().from(workOrders).where(eq(workOrders.loanId, loan.id)),
  ]);
  const issuable = loan.status === "reserved" && loan.startDay <= today && loan.endDay >= today;

  return (
    <main className="page stack-lg">
      <Link href="/admin/rezervacije" className="btn btn-quiet btn-sm" style={{ justifySelf: "start" }}><ArrowLeft size={15} />Rezervacije</Link>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div className="row" style={{ gap: 20, flexWrap: "nowrap" }}>
          <Thumb src={item.image} style={{ width: 140, height: 96, flex: "none" }} />
          <div className="stack" style={{ gap: 6 }}>
            <LoanStatus loan={loan} />
            <h1 className="display-sm">{item.name}</h1>
            <p className="data">{item.type === "bike" ? `Vel. ${item.size} · ${item.code}${item.serial ? ` · SN ${item.serial}` : ""}` : `${pieces(loan.quantity)} · ${item.code}`}</p>
          </div>
        </div>
      </div>

      <div className="cols">
        <div className="stack-lg">
          {loan.status === "reserved" && (
            <section className="panel panel-pad stack">
              <h2 className="title">Izdaja</h2>
              {!issuable && <p className="notice warn">{loan.startDay > today ? `Izdaja bo mogoča od ${period(loan.startDay, loan.startDay)}.` : "Termin je potekel. Rezervacijo prekličite."}</p>}
              {item.condition === "service" && <p className="notice warn">Artikel čaka na servisni pregled. <Link href={`/admin/servis/${item.id}`}>Odpri pregled</Link></p>}
              <div className="stack" style={{ gap: 8 }}>
                <b className="small">Stanje artikla pred izdajo</b>
                {open.length ? <DamageList damages={open} /> : <p className="small muted">Evidentiranih poškodb ni.</p>}
              </div>
              {issuable && (
                <ActionForm action={issue} className="stack">
                  <input type="hidden" name="loanId" value={loan.id} />
                  <b className="small">QR koda artikla</b>
                  <QrInput />
                  <label className="check"><input type="checkbox" name="ack" required /><span className="small">Prevzemnik je pregledal artikel in potrjuje prikazano stanje{open.length ? ` (${open.length} evidentiranih poškodb)` : ", brez evidentiranih poškodb"}.</span></label>
                  <div className="row"><Submit>Izdaj</Submit></div>
                </ActionForm>
              )}
            </section>
          )}

          {loan.status === "out" && (
            <section className="panel panel-pad stack">
              <h2 className="title">Vračilo</h2>
              <ActionForm action={receive} className="stack">
                <input type="hidden" name="loanId" value={loan.id} />
                <div className="form-grid">
                  <label className="field"><span>Kdo je vrnil</span><input name="receiverName" required defaultValue={loan.contact} /></label>
                  {loan.cleaningFeeLimitCents > 0 && (
                    <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
                      <span>Je kolo očiščeno?</span>
                      <div className="choice-row">
                        <label className="choice"><input type="radio" name="clean" value="yes" required /><span>Da</span></label>
                        <label className="choice"><input type="radio" name="clean" value="no" /><span>Ne</span></label>
                      </div>
                    </fieldset>
                  )}
                  <label className="field full"><span>Ugotovitve pregleda ob vračilu</span><textarea name="findings" required placeholder="Npr. brez novih poškodb, odrgnina na levi ročici" /></label>
                  <label className="field full"><span>Interna opomba</span><input name="notes" /></label>
                </div>
                {loan.cleaningFeeLimitCents > 0 && <label className="check"><input type="checkbox" name="chargeCleaning" /><span className="small">Zaračunaj čiščenje {money(loan.cleaningFeeLimitCents)} (samo če kolo ni očiščeno)</span></label>}
                <p className="small muted">Ob vračilu se odpre delovni nalog, artikel gre na servisni pregled.{loan.endDay < today ? ` Zamuda se obračuna samodejno.` : ""}</p>
                <div className="row"><Submit>Evidentiraj vračilo</Submit></div>
              </ActionForm>
            </section>
          )}

          {loan.status === "returned" && order && (
            <section className="panel panel-pad stack" style={{ gap: 8 }}>
              <h2 className="title">Delovni nalog {order.number}</h2>
              <p className="small">{order.findings}</p>
              <Link className="btn btn-sm" href={`/admin/nalogi/${order.id}`} style={{ justifySelf: "start" }}>Odpri nalog</Link>
            </section>
          )}

          {loan.deliveryMode === "post" && loan.status !== "cancelled" && (
            <section className="panel panel-pad stack">
              <h2 className="title">Poštnina</h2>
              <ActionForm action={setShipping} className="form-grid">
                <input type="hidden" name="loanId" value={loan.id} />
                <label className="field"><span>Znesek (€)</span><input name="fee" inputMode="decimal" defaultValue={loan.shippingFeeCents == null ? "" : (loan.shippingFeeCents / 100).toFixed(2)} required /></label>
                <label className="field"><span>Številka pošiljke</span><input name="reference" defaultValue={loan.shippingReference} /></label>
                <div className="full"><Submit className="btn">Shrani poštnino</Submit></div>
              </ActionForm>
            </section>
          )}

          {loan.status === "reserved" && (
            <ActionForm action={adminCancel} confirm="Prekličem to rezervacijo? Trgovec dobi obvestilo.">
              <input type="hidden" name="loanId" value={loan.id} />
              <Submit className="btn btn-danger">Prekliči rezervacijo</Submit>
            </ActionForm>
          )}
        </div>

        <aside className="stack">
          <section className="panel panel-pad stack" style={{ gap: 12 }}>
            <dl className="specs">
              <dt>Termin</dt><dd>{period(loan.startDay, loan.endDay)}, {days(dayCount(loan.startDay, loan.endDay))}</dd>
              <dt>Trgovina</dt><dd>{loan.company}</dd>
              <dt>Kontakt</dt><dd>{loan.contact || "Ni vpisan"}</dd>
              <dt>Telefon</dt><dd>{loan.phone ? <a href={`tel:${loan.phone}`}>{loan.phone}</a> : "Ni vpisan"}</dd>
              <dt>E-naslov</dt><dd>{loan.email ? <a href={`mailto:${loan.email}`}>{loan.email}</a> : "Ni vpisan"}</dd>
              <dt>Prevzem</dt><dd>{DELIVERY[loan.deliveryMode]}{loan.deliveryAddress ? `, ${loan.deliveryAddress}` : ""}</dd>
              {loan.issuedAt && <><dt>Izdano</dt><dd>{dateTime(loan.issuedAt)}</dd></>}
              {loan.returnedAt && <><dt>Vrnjeno</dt><dd>{dateTime(loan.returnedAt)}</dd></>}
              <dt>Ustvarjeno</dt><dd>{dateTime(loan.createdAt)}</dd>
            </dl>
            {loan.notes && <p className="notice">{loan.notes}</p>}
            <SnapshotNote snapshot={loan.damageSnapshot} />
          </section>
          <section className="panel panel-pad"><Costs loan={loan} /></section>
          {siblings.length > 0 && (
            <section className="panel panel-pad stack" style={{ gap: 8 }}>
              <h2 className="small" style={{ fontWeight: 600 }}>Ista rezervacija</h2>
              {siblings.map((s) => <Link key={s.loan.id} href={`/admin/rezervacije/${s.loan.id}`} className="row between small" style={{ textDecoration: "none" }}><span>{s.item.name}{s.item.type === "event" ? ` × ${s.loan.quantity}` : ""}</span><LoanStatus loan={s.loan} /></Link>)}
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
