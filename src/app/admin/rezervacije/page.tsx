import Link from "next/link";
import { and, desc, eq, gte, isNull, lt, lte, ne, or, type SQL } from "drizzle-orm";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db } from "@/db";
import { blocks, items, loans } from "@/db/schema";
import { addDays, dayKey, dayRange, isDay, weekday } from "@/lib/dates";
import { period, pieces } from "@/lib/format";
import { LoanStatus, loanState } from "@/components/loan-parts";

export const metadata = { title: "Rezervacije" };
const SPAN = 21;

const FILTERS: Record<string, { label: string; where: (today: string) => SQL | undefined }> = {
  odprte: { label: "Odprte", where: () => eq(loans.status, "reserved") },
  izdane: { label: "Na testu", where: () => eq(loans.status, "out") },
  zamude: { label: "Zamude", where: (t) => and(eq(loans.status, "out"), lt(loans.endDay, t)) },
  vrnjene: { label: "Vrnjene", where: () => eq(loans.status, "returned") },
  preklicane: { label: "Preklicane", where: () => eq(loans.status, "cancelled") },
};

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<{ od?: string; filter?: string; vrsta?: string; skupina?: string }> }) {
  const p = await searchParams;
  const today = dayKey();
  const start = p.od && isDay(p.od) ? p.od : addDays(today, -3);
  const end = addDays(start, SPAN - 1);
  const days = dayRange(start, end);
  const kind = p.vrsta === "oprema" ? "event" : "bike";
  const filter = p.filter && FILTERS[p.filter] ? p.filter : "odprte";

  const [fleet, windowLoans, windowBlocks, listRows] = await Promise.all([
    db.select().from(items).where(and(isNull(items.deletedAt), eq(items.type, kind))).orderBy(items.category, items.name),
    db.select().from(loans).where(and(ne(loans.status, "cancelled"), lte(loans.startDay, end), or(gte(loans.endDay, start), eq(loans.status, "out"), gte(loans.returnedDay, start)))),
    db.select().from(blocks).where(and(isNull(blocks.cancelledAt), lte(blocks.startDay, end), gte(blocks.endDay, start))),
    db.select({ loan: loans, item: items }).from(loans).innerJoin(items, eq(items.id, loans.itemId))
      .where(p.skupina ? eq(loans.groupId, p.skupina) : FILTERS[filter].where(today))
      .orderBy(filter === "vrnjene" || filter === "preklicane" ? desc(loans.startDay) : loans.startDay).limit(200),
  ]);

  const q = (o: Record<string, string>) => `?${new URLSearchParams({ od: start, vrsta: p.vrsta ?? "", filter, ...o })}`;

  return (
    <main className="page stack-lg">
      <div className="page-head">
        <div><h1 className="display">Rezervacije</h1><p className="data">{period(start, end)}</p></div>
        <Link className="btn btn-primary" href="/admin/rezervacije/nova">Nova rezervacija</Link>
      </div>

      <section className="stack" style={{ gap: 12 }}>
        <div className="row between">
          <div className="chips">
            <Link className="chip" aria-pressed={kind === "bike"} href={q({ vrsta: "" })} style={{ display: "inline-flex", alignItems: "center" }}>Kolesa</Link>
            <Link className="chip" aria-pressed={kind === "event"} href={q({ vrsta: "oprema" })} style={{ display: "inline-flex", alignItems: "center" }}>Oprema</Link>
          </div>
          <div className="row" style={{ gap: 4 }}>
            <Link className="icon-btn" aria-label="Teden nazaj" href={q({ od: addDays(start, -7) })}><ChevronLeft size={18} /></Link>
            <Link className="btn btn-sm" href={q({ od: addDays(today, -3) })}>Danes</Link>
            <Link className="icon-btn" aria-label="Teden naprej" href={q({ od: addDays(start, 7) })}><ChevronRight size={18} /></Link>
          </div>
        </div>
        <div className="timeline">
          <table>
            <thead>
              <tr>
                <th className="name">{kind === "bike" ? "Kolo" : "Oprema"}</th>
                {days.map((d) => <th key={d} className={`${weekday(d) > 4 ? "wknd" : ""} ${d === today ? "today" : ""}`}>{Number(d.slice(8))}<br />{"PTSČPSN"[weekday(d)]}</th>)}
              </tr>
            </thead>
            <tbody>
              {fleet.map((item) => {
                const mine = windowLoans.filter((l) => l.itemId === item.id);
                const mineBlocks = windowBlocks.filter((b) => b.itemId === item.id);
                return (
                  <tr key={item.id}>
                    <th className="name"><Link href={`/admin/artikli/${item.id}`} style={{ color: "inherit", textDecoration: "none" }}>{item.name}</Link><small>{item.type === "bike" ? `${item.size} · ${item.code}` : `zaloga ${item.quantity}`}{item.condition === "service" ? " · servis" : ""}</small></th>
                    {days.map((d) => {
                      const loan = mine.find((l) => {
                        const until = l.status === "out" && l.endDay < today ? today : l.returnedDay && l.returnedDay > l.endDay ? l.returnedDay : l.endDay;
                        return l.startDay <= d && until >= d;
                      });
                      const block = !loan && mineBlocks.find((b) => b.startDay <= d && b.endDay >= d);
                      const wk = weekday(d) > 4 ? "wknd" : "";
                      if (loan) {
                        const st = loanState(loan, today);
                        const cls = st === "late" ? "late" : st === "returned" ? "returned" : st === "out" ? "" : "reserved";
                        const edge = `${loan.startDay === d || d === start ? " start" : ""}${(st === "late" ? today : loan.returnedDay && loan.returnedDay > loan.endDay ? loan.returnedDay : loan.endDay) === d ? " end" : ""}`;
                        const extra = item.type === "event" ? mine.filter((l) => l.startDay <= d && l.endDay >= d).reduce((n, l) => n + l.quantity, 0) : 0;
                        return <td key={d} className={wk}><Link className={`bar ${cls}${edge}`} href={`/admin/rezervacije/${loan.id}`} title={`${loan.company}: ${period(loan.startDay, loan.endDay)}${extra ? `, ${extra} od ${item.quantity}` : ""}`} aria-label={`${loan.company}, ${period(loan.startDay, loan.endDay)}`} /></td>;
                      }
                      if (block) return <td key={d} className={wk}><span className={`bar block${block.startDay === d ? " start" : ""}${block.endDay === d ? " end" : ""}`} title={`Blokirano${block.reason ? `: ${block.reason}` : ""}`} /></td>;
                      return <td key={d} className={wk} />;
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="legend">
          <span><i style={{ background: "var(--turkiz)" }} />Rezervirano</span>
          <span><i style={{ background: "var(--petrol)" }} />Na testu</span>
          <span><i style={{ background: "var(--late)" }} />Zamuda</span>
          <span><i style={{ background: "var(--siva-t)" }} />Vrnjeno</span>
          <span><i style={{ background: "repeating-linear-gradient(-45deg, var(--siva) 0 3px, var(--kamen) 3px 7px)" }} />Blokirano</span>
        </div>
      </section>

      <section className="stack" style={{ gap: 0 }}>
        <nav className="tabs" aria-label="Filter">
          {Object.entries(FILTERS).map(([key, f]) => <Link key={key} href={q({ filter: key, skupina: "" })} aria-current={!p.skupina && filter === key ? "page" : undefined}>{f.label}</Link>)}
          {p.skupina && <a aria-current="page">Nova rezervacija</a>}
        </nav>
        {listRows.length ? (
          <div className="panel table-wrap">
            <table className="table">
              <thead><tr><th>Artikel</th><th>Trgovina</th><th>Termin</th><th>Prevzem</th><th>Stanje</th></tr></thead>
              <tbody>
                {listRows.map(({ loan, item }) => (
                  <tr key={loan.id}>
                    <td><Link className="rowlink" href={`/admin/rezervacije/${loan.id}`}>{item.name}</Link><div className="data">{item.type === "bike" ? `${item.size} · ${item.code}` : `${pieces(loan.quantity)} · ${item.code}`}</div></td>
                    <td>{loan.company}<div className="small muted">{loan.contact}</div></td>
                    <td className="small">{period(loan.startDay, loan.endDay)}</td>
                    <td className="small">{loan.deliveryMode === "post" ? "Pošta" : loan.deliveryMode === "self" ? "Lasten prevoz" : "Kranj"}</td>
                    <td><LoanStatus loan={loan} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted small" style={{ padding: "12px 0" }}>V tem pogledu ni rezervacij.</p>}
      </section>
    </main>
  );
}

