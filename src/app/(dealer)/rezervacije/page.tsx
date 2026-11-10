import Link from "next/link";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db";
import { items, loans, workOrderLines, workOrders } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { dayCount } from "@/lib/dates";
import { days, period, pieces } from "@/lib/format";
import { cancelOwnLoan } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Costs, LoanStatus, SnapshotNote, WorkOrderNote } from "@/components/loan-parts";
import { ClearSelection } from "@/components/clear-selection";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Moje rezervacije" };

export default async function MyBookingsPage({ searchParams }: { searchParams: Promise<{ pogled?: string; potrjeno?: string }> }) {
  const user = await requireUser();
  const { pogled, potrjeno } = await searchParams;
  const history = pogled === "zgodovina";
  const rows = await db.select({ loan: loans, item: items }).from(loans).innerJoin(items, eq(items.id, loans.itemId))
    .where(and(eq(loans.dealerId, user.id), history ? eq(loans.status, "returned") : and(ne(loans.status, "returned"), ne(loans.status, "cancelled"))))
    .orderBy(history ? desc(loans.startDay) : loans.startDay);
  const loanIds = rows.map((r) => r.loan.id);
  const orders = loanIds.length ? await db.select().from(workOrders).where(inArray(workOrders.loanId, loanIds)) : [];
  const lines = orders.length ? await db.select().from(workOrderLines).where(inArray(workOrderLines.orderId, orders.map((o) => o.id))) : [];

  return (
    <main className="page">
      {potrjeno && <ClearSelection />}
      <div className="page-head">
        <div><h1 className="display">Moje rezervacije</h1><p className="data">{user.company || user.email}</p></div>
        <Link className="btn btn-primary" href="/">Nova rezervacija</Link>
      </div>
      {potrjeno && <p className="notice" style={{ marginBottom: 20 }}>Rezervacija je potrjena. Potrditev smo poslali na vaš e-naslov.</p>}
      <nav className="tabs" aria-label="Pogled">
        <Link href="/rezervacije" aria-current={!history ? "page" : undefined}>Aktualne</Link>
        <Link href="/rezervacije?pogled=zgodovina" aria-current={history ? "page" : undefined}>Zgodovina</Link>
      </nav>
      {rows.length ? (
        <div className="panel">
          {rows.map(({ loan, item }) => {
            const order = orders.find((o) => o.loanId === loan.id);
            return (
              <article key={loan.id} className="booking">
                <Thumb src={item.image} />
                <div className="stack" style={{ gap: 6 }}>
                  <LoanStatus loan={loan} />
                  <h2 className="title">{item.name}</h2>
                  <p className="data">{item.type === "bike" ? `Vel. ${item.size} · ${item.code}` : `${pieces(loan.quantity)} · ${item.code}`}</p>
                  <p>{period(loan.startDay, loan.endDay)} <span className="muted">· {days(dayCount(loan.startDay, loan.endDay))}</span></p>
                  <SnapshotNote snapshot={loan.damageSnapshot} />
                  {order && <WorkOrderNote order={order} lines={lines.filter((l) => l.orderId === order.id)} />}
                </div>
                <div className="stack" style={{ justifyItems: "end" }}>
                  <Costs loan={loan} />
                  {loan.status === "reserved" && (
                    <ActionForm action={cancelOwnLoan} confirm={`Prekličem rezervacijo za ${item.name}?`}>
                      <input type="hidden" name="loanId" value={loan.id} />
                      <Submit className="btn btn-sm btn-danger">Prekliči</Submit>
                    </ActionForm>
                  )}
                  {loan.status === "out" && <p className="small muted">Vračilo evidentira Proloco, ko artikel prevzame nazaj.</p>}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="panel empty-state">
          <p className="title">{history ? "Še brez vrnjenih testov" : "Ni odprtih rezervacij"}</p>
          <p className="muted">{history ? "Tu se zbirajo zaključeni testi z obračunom in delovnim nalogom." : "Izberite kolesa in termin, rezervacija se prikaže tukaj."}</p>
          {!history && <Link className="btn btn-primary" href="/">Izberite kolesa</Link>}
        </div>
      )}
    </main>
  );
}
