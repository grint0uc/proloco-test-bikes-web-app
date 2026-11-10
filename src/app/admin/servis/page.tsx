import Link from "next/link";
import { and, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { ArrowRight } from "lucide-react";
import { db } from "@/db";
import { inspections, items } from "@/db/schema";
import { dateTime } from "@/lib/format";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Servis" };

export default async function ServicePage({ searchParams }: { searchParams: Promise<{ sproscen?: string }> }) {
  const { sproscen } = await searchParams;
  const [waiting, recent] = await Promise.all([
    db.select({ item: items, inspection: inspections }).from(items).leftJoin(inspections, and(eq(inspections.itemId, items.id), isNull(inspections.completedAt)))
      .where(and(eq(items.condition, "service"), isNull(items.deletedAt))).orderBy(items.name),
    db.select({ item: items, inspection: inspections }).from(inspections).innerJoin(items, eq(items.id, inspections.itemId))
      .where(isNotNull(inspections.completedAt)).orderBy(desc(inspections.completedAt)).limit(15),
  ]);
  return (
    <main className="page stack-lg">
      <div className="page-head" style={{ marginBottom: 0 }}><div><h1 className="display">Servis</h1><p className="data">Po vsakem vračilu artikel čaka na pregled</p></div></div>
      {sproscen && <p className="notice">Pregled je zaključen, artikel je spet na voljo.</p>}
      {waiting.length ? (
        <div className="panel table-wrap">
          <table className="table"><tbody>
            {waiting.map(({ item, inspection }) => (
              <tr key={item.id}>
                <td style={{ width: 80 }}><Thumb src={item.image} /></td>
                <td><Link className="rowlink" href={`/admin/servis/${item.id}`}>{item.name}</Link><div className="data">{item.code}</div></td>
                <td className="small muted">{inspection ? `Odprto ${dateTime(inspection.createdAt)}` : "Brez odprtega pregleda"}</td>
                <td className="small">{inspection?.checks.length ? `${inspection.checks.length} od 6 točk` : ""}</td>
                <td className="right"><Link className="btn btn-sm btn-primary" href={`/admin/servis/${item.id}`}>Pregled <ArrowRight size={14} /></Link></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      ) : (
        <div className="panel empty-state"><p className="title">Vse je pripravljeno</p><p className="muted">Noben artikel ne čaka na pregled.</p></div>
      )}
      {recent.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          <h2 className="title">Zadnji zaključeni pregledi</h2>
          <div className="panel table-wrap"><table className="table"><tbody>
            {recent.map(({ item, inspection }) => (
              <tr key={inspection.id}><td><Link className="rowlink" href={`/admin/artikli/${item.id}`}>{item.name}</Link></td><td className="small">{inspection.technicianName}</td><td className="small muted">{dateTime(inspection.completedAt!)}</td><td className="small muted">{inspection.notes}</td></tr>
            ))}
          </tbody></table></div>
        </section>
      )}
    </main>
  );
}
