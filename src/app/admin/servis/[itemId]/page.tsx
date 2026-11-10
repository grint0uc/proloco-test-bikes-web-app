import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { inspections, items, loans, workOrders } from "@/db/schema";
import { checksFor } from "@/lib/checks";
import { period } from "@/lib/format";
import { unresolvedDamages } from "@/server/booking";
import { saveInspection } from "@/app/admin/actions";
import { ActionForm } from "@/components/action-form";
import { DamageDrafts } from "@/components/damage-drafts";
import { DamageList } from "@/components/damage-list";
import { InspectionButtons } from "@/components/inspection-buttons";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Servisni pregled" };

export default async function InspectionPage({ params }: { params: Promise<{ itemId: string }> }) {
  const { itemId } = await params;
  if (!/^[0-9a-f-]{36}$/.test(itemId)) notFound();
  const [item] = await db.select().from(items).where(eq(items.id, itemId));
  if (!item) notFound();
  const [[open], damages] = await Promise.all([
    db.select().from(inspections).where(and(eq(inspections.itemId, itemId), isNull(inspections.completedAt))),
    unresolvedDamages(itemId),
  ]);
  const [source] = open?.loanId ? await db.select({ loan: loans, order: workOrders }).from(loans).leftJoin(workOrders, eq(workOrders.loanId, loans.id)).where(eq(loans.id, open.loanId)) : [];
  const checks = checksFor(item.type);

  return (
    <main className="page stack-lg">
      <Link href="/admin/servis" className="btn btn-quiet btn-sm" style={{ justifySelf: "start" }}><ArrowLeft size={15} />Servis</Link>
      <div className="row" style={{ gap: 20, flexWrap: "nowrap" }}>
        <Thumb src={item.image} style={{ width: 140, height: 96, flex: "none" }} />
        <div><h1 className="display-sm">{item.name}</h1><p className="data">{item.code}{item.serial ? ` · SN ${item.serial}` : ""}</p></div>
      </div>
      {item.condition !== "service" && <p className="notice">Artikel je pripravljen. Pregled lahko vseeno shranite, sprostitev ni potrebna.</p>}
      {source && (
        <p className="notice">
          Vrnil {source.loan.company}, termin {period(source.loan.startDay, source.loan.endDay)}.
          {source.order && <> Ugotovitve ob vračilu: {source.order.findings} <Link href={`/admin/nalogi/${source.order.id}`}>Delovni nalog</Link></>}
        </p>
      )}
      <ActionForm action={saveInspection} className="cols">
        <input type="hidden" name="itemId" value={item.id} />
        <div className="stack-lg">
          <section className="panel panel-pad stack">
            <h2 className="title">Kontrolni seznam</h2>
            {checks.map((c) => (
              <label key={c.id} className="check"><input type="checkbox" name="check" value={c.id} defaultChecked={open?.checks.includes(c.id)} /><span>{c.label}</span></label>
            ))}
          </section>
          <section className="panel panel-pad stack">
            <h2 className="title">Poškodbe</h2>
            {damages.length > 0 && <><p className="small muted">Odprte poškodbe. Označite tiste, ki so odpravljene.</p><DamageList damages={damages} resolvable /></>}
            <DamageDrafts itemId={item.id} />
          </section>
        </div>
        <aside className="panel panel-pad stack" style={{ position: "sticky", top: 20 }}>
          <label className="field"><span>Serviser</span><input name="technician" required defaultValue={open?.technicianName} autoComplete="name" /></label>
          <label className="field"><span>Opombe</span><textarea name="notes" defaultValue={open?.notes} /></label>
          <InspectionButtons />
        </aside>
      </ActionForm>
    </main>
  );
}
