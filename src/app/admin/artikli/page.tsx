import Link from "next/link";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { items } from "@/db/schema";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Artikli" };

const VIEWS = { kolesa: "Kolesa", oprema: "Oprema", izbrisani: "Izbrisani" } as const;

export default async function ItemsPage({ searchParams }: { searchParams: Promise<{ pogled?: string }> }) {
  const { pogled } = await searchParams;
  const view = (pogled && pogled in VIEWS ? pogled : "kolesa") as keyof typeof VIEWS;
  const rows = await db.select().from(items)
    .where(view === "izbrisani" ? isNotNull(items.deletedAt) : and(isNull(items.deletedAt), eq(items.type, view === "oprema" ? "event" : "bike")))
    .orderBy(items.category, items.name, items.size);
  return (
    <main className="page">
      <div className="page-head">
        <div><h1 className="display">Artikli</h1><p className="data">{rows.length} v pogledu</p></div>
        <Link className="btn btn-primary" href="/admin/artikli/nov">Dodaj artikel</Link>
      </div>
      <nav className="tabs" aria-label="Pogled">
        {Object.entries(VIEWS).map(([k, label]) => <Link key={k} href={`/admin/artikli?pogled=${k}`} aria-current={view === k ? "page" : undefined}>{label}</Link>)}
      </nav>
      {rows.length ? (
        <div className="panel table-wrap">
          <table className="table">
            <thead><tr><th /><th>Naziv</th><th>Šifra</th>{view !== "oprema" && <th>Serijska št.</th>}<th>{view === "oprema" ? "Zaloga" : "Velikost"}</th><th>Stanje</th></tr></thead>
            <tbody>
              {rows.map((i) => (
                <tr key={i.id}>
                  <td style={{ width: 80 }}><Thumb src={i.image} /></td>
                  <td><Link className="rowlink" href={`/admin/artikli/${i.id}`}>{i.name}</Link><div className="small muted">{i.category}</div></td>
                  <td className="num small">{i.code}</td>
                  {view !== "oprema" && <td className="num small">{i.serial || <span className="muted">ni vpisana</span>}</td>}
                  <td className="num small">{i.type === "event" ? i.quantity : i.size}</td>
                  <td>{i.deletedAt ? <span className="status off">Izbrisan</span> : !i.active ? <span className="status off">Umaknjen</span> : i.condition === "service" ? <span className="status service">Servis</span> : <span className="status free">V ponudbi</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="panel empty-state"><p className="title">Prazno</p><p className="muted">{view === "izbrisani" ? "Ni izbrisanih artiklov." : "Dodajte prvi artikel."}</p></div>
      )}
    </main>
  );
}
