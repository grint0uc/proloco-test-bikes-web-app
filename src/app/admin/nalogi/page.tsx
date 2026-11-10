import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { items, loans, workOrderLines, workOrders } from "@/db/schema";
import { dateTime, money } from "@/lib/format";

export const metadata = { title: "Delovni nalogi" };
const STATUS = { open: ["Odprt", "free"], in_progress: ["V delu", "service"], completed: ["Zaključen", "taken"] } as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ pogled?: string }> }) {
  const { pogled } = await searchParams;
  const closed = pogled === "zakljuceni";
  const rows = await db.select({ order: workOrders, item: items, loan: loans }).from(workOrders)
    .innerJoin(items, eq(items.id, workOrders.itemId)).innerJoin(loans, eq(loans.id, workOrders.loanId))
    .where(closed ? eq(workOrders.status, "completed") : inArray(workOrders.status, ["open", "in_progress"]))
    .orderBy(desc(workOrders.createdAt)).limit(200);
  const lines = rows.length ? await db.select().from(workOrderLines).where(inArray(workOrderLines.orderId, rows.map((r) => r.order.id))) : [];
  return (
    <main className="page">
      <div className="page-head"><div><h1 className="display">Delovni nalogi</h1><p className="data">Odpre se ob vsakem vračilu</p></div></div>
      <nav className="tabs"><Link href="/admin/nalogi" aria-current={!closed ? "page" : undefined}>Odprti</Link><Link href="/admin/nalogi?pogled=zakljuceni" aria-current={closed ? "page" : undefined}>Zaključeni</Link></nav>
      {rows.length ? (
        <div className="panel table-wrap">
          <table className="table">
            <thead><tr><th>Nalog</th><th>Artikel</th><th>Trgovina</th><th>Odprt</th><th className="right">Postavke</th><th>Stanje</th></tr></thead>
            <tbody>
              {rows.map(({ order, item, loan }) => (
                <tr key={order.id}>
                  <td><Link className="rowlink num" href={`/admin/nalogi/${order.id}`}>{order.number}</Link></td>
                  <td>{item.name}<div className="data">{item.code}</div></td>
                  <td>{loan.company}</td>
                  <td className="small muted">{dateTime(order.createdAt)}</td>
                  <td className="right num">{money(lines.filter((l) => l.orderId === order.id).reduce((n, l) => n + l.amountCents, 0))}</td>
                  <td><span className={`status ${STATUS[order.status][1]}`}>{STATUS[order.status][0]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <div className="panel empty-state"><p className="title">{closed ? "Ni zaključenih nalogov" : "Ni odprtih nalogov"}</p><p className="muted">Nalog se odpre samodejno, ko evidentirate vračilo.</p></div>}
    </main>
  );
}
