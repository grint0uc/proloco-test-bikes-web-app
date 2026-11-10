import Link from "next/link";
import { and, eq, gt, isNull, lt, lte, sql, type SQL } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/db";
import { items, loans } from "@/db/schema";
import { addDays, dayKey } from "@/lib/dates";
import { dayLong, dayShort, period, pieces } from "@/lib/format";
import { LoanStatus } from "@/components/loan-parts";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Danes" };

async function list(where: SQL | undefined) {
  return db.select({ loan: loans, item: items }).from(loans).innerJoin(items, eq(items.id, loans.itemId)).where(where).orderBy(loans.startDay, loans.company);
}

export default async function TodayPage() {
  const today = dayKey();
  const [pickups, returns, late, upcoming, [service]] = await Promise.all([
    list(and(eq(loans.status, "reserved"), lte(loans.startDay, today), sql`${loans.endDay} >= ${today}`)),
    list(and(eq(loans.status, "out"), eq(loans.endDay, today))),
    list(and(eq(loans.status, "out"), lt(loans.endDay, today))),
    list(and(eq(loans.status, "reserved"), gt(loans.startDay, today), lte(loans.startDay, addDays(today, 7)))),
    db.select({ n: sql<number>`count(*)::int` }).from(items).where(and(eq(items.condition, "service"), isNull(items.deletedAt))),
  ]);
  const expired = await list(and(eq(loans.status, "reserved"), lt(loans.endDay, today)));

  return (
    <main className="page stack-lg">
      <div className="page-head">
        <div><h1 className="display">Danes</h1><p className="data">{dayLong(today)}</p></div>
        <Link className="btn btn-primary" href="/admin/rezervacije/nova">Nova rezervacija</Link>
      </div>
      <div className="kpis">
        <a href="#prevzemi"><span className="data">Prevzemi</span><b>{pickups.length}</b></a>
        <a href="#vracila"><span className="data">Vračila danes</span><b>{returns.length}</b></a>
        <a href="#zamude"><span className="data">Zamude</span><b className={late.length ? "bad" : ""}>{late.length}</b></a>
        <Link href="/admin/servis"><span className="data">Na servisu</span><b>{service.n}</b></Link>
      </div>

      <Section id="prevzemi" title="Za izdajo" empty="Danes ni načrtovanih prevzemov." rows={pickups} />
      <Section id="vracila" title="Vračila danes" empty="Danes ni rokov za vračilo." rows={returns} />
      {late.length > 0 && <Section id="zamude" title="Zamude" empty="" rows={late} />}
      {expired.length > 0 && <Section id="potekle" title="Potekle rezervacije" note="Termin je mimo, artikel ni bil izdan. Rezervacijo prekličite." empty="" rows={expired} />}
      <Section id="teden" title="Naslednjih 7 dni" empty="V naslednjem tednu ni novih prevzemov." rows={upcoming} showDate />
    </main>
  );
}

function Section({ id, title, rows, empty, note, showDate }: { id: string; title: string; rows: Awaited<ReturnType<typeof list>>; empty: string; note?: string; showDate?: boolean }) {
  return (
    <section id={id} className="stack" style={{ gap: 10 }}>
      <div className="row between"><h2 className="title">{title}</h2>{note && <span className="small muted">{note}</span>}</div>
      {rows.length ? (
        <div className="panel table-wrap">
          <table className="table">
            <tbody>
              {rows.map(({ loan, item }) => (
                <tr key={loan.id}>
                  <td style={{ width: 80 }} className="hide-sm"><Thumb src={item.image} /></td>
                  <td><Link className="rowlink" href={`/admin/rezervacije/${loan.id}`}>{item.name}</Link><div className="data">{item.type === "bike" ? `${item.size} · ${item.code}` : `${pieces(loan.quantity)} · ${item.code}`}</div></td>
                  <td className="hide-sm">{loan.company}<div className="small muted">{loan.contact}{loan.phone ? `, ${loan.phone}` : ""}</div></td>
                  <td className="num small">{showDate ? dayShort(loan.startDay) : period(loan.startDay, loan.endDay)}</td>
                  <td className="hide-sm"><LoanStatus loan={loan} /></td>
                  <td className="right"><Link className="btn btn-sm" href={`/admin/rezervacije/${loan.id}`}>Odpri <ArrowRight size={14} /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="muted small">{empty}</p>}
    </section>
  );
}

export const dynamic = "force-dynamic";
