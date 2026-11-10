import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { items, loans, workOrderLines, workOrders } from "@/db/schema";
import { dateTime, money, period } from "@/lib/format";
import { saveWorkOrder } from "@/app/admin/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Costs } from "@/components/loan-parts";
import { OrderLines } from "@/components/order-lines";

export const metadata = { title: "Delovni nalog" };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [row] = await db.select({ order: workOrders, item: items, loan: loans }).from(workOrders).innerJoin(items, eq(items.id, workOrders.itemId)).innerJoin(loans, eq(loans.id, workOrders.loanId)).where(eq(workOrders.id, id));
  if (!row) notFound();
  const { order, item, loan } = row;
  const lines = await db.select().from(workOrderLines).where(eq(workOrderLines.orderId, id));
  return (
    <main className="page stack-lg">
      <Link href="/admin/nalogi" className="btn btn-quiet btn-sm" style={{ justifySelf: "start" }}><ArrowLeft size={15} />Delovni nalogi</Link>
      <div><h1 className="display-sm">{order.number}</h1><p className="data">{item.name} · {item.code}</p></div>
      <div className="cols">
        <ActionForm action={saveWorkOrder} className="panel panel-pad stack-lg">
          <input type="hidden" name="id" value={order.id} />
          <OrderLines initial={lines} />
          {loan.returnedClean === false && <p className="small muted">Kolo vrnjeno neočiščeno. Čiščenje po dogovorjeni tarifi: {money(loan.cleaningFeeLimitCents)}.</p>}
          <div className="form-grid">
            <label className="field"><span>Stanje</span>
              <select name="status" defaultValue={order.status}><option value="open">Odprt</option><option value="in_progress">V delu</option><option value="completed">Zaključen</option></select>
            </label>
            <label className="field full"><span>Opombe servisa (vidi jih trgovec)</span><textarea name="serviceNotes" defaultValue={order.serviceNotes} /></label>
          </div>
          <div className="row"><Submit>Shrani nalog</Submit></div>
        </ActionForm>
        <aside className="stack">
          <section className="panel panel-pad">
            <dl className="specs">
              <dt>Trgovina</dt><dd><Link href={`/admin/rezervacije/${loan.id}`}>{loan.company}</Link></dd>
              <dt>Termin</dt><dd>{period(loan.startDay, loan.endDay)}</dd>
              <dt>Vrnil</dt><dd>{order.receiverName}</dd>
              <dt>Prevzel</dt><dd>{order.receivedBy}</dd>
              <dt>Odprt</dt><dd>{dateTime(order.createdAt)}</dd>
            </dl>
            <p className="small" style={{ marginTop: 12 }}><b>Ugotovitve:</b> {order.findings}</p>
          </section>
          <section className="panel panel-pad"><Costs loan={loan} /></section>
        </aside>
      </div>
    </main>
  );
}
