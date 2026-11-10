import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { blocks, items, loans } from "@/db/schema";
import { dayKey } from "@/lib/dates";
import { period, pieces } from "@/lib/format";
import { unresolvedDamages } from "@/server/booking";
import { addBlock, cancelBlock, deleteItem, restoreItem, sendToService, setItemActive, updateItem } from "@/app/admin/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { DamageList } from "@/components/damage-list";
import { ItemForm } from "@/components/item-form";
import { LoanStatus } from "@/components/loan-parts";

export const metadata = { title: "Artikel" };

export default async function ItemPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ shranjeno?: string }> }) {
  const { id } = await params;
  const { shranjeno } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [item] = await db.select().from(items).where(eq(items.id, id));
  if (!item) notFound();
  const today = dayKey();
  const [history, itemBlocks, open, categories] = await Promise.all([
    db.select().from(loans).where(eq(loans.itemId, id)).orderBy(desc(loans.startDay)).limit(30),
    db.select().from(blocks).where(and(eq(blocks.itemId, id), isNull(blocks.cancelledAt), gte(blocks.endDay, today))).orderBy(blocks.startDay),
    unresolvedDamages(id),
    db.selectDistinct({ c: items.category }).from(items).then((r) => r.map((x) => x.c).sort()),
  ]);

  return (
    <main className="page stack-lg">
      <Link href={`/admin/artikli?pogled=${item.deletedAt ? "izbrisani" : item.type === "event" ? "oprema" : "kolesa"}`} className="btn btn-quiet btn-sm" style={{ justifySelf: "start" }}><ArrowLeft size={15} />Artikli</Link>
      <div className="page-head" style={{ marginBottom: 0 }}>
        <div><h1 className="display-sm">{item.name}</h1><p className="data">{item.code}{item.type === "event" ? ` · zaloga ${item.quantity}` : ` · vel. ${item.size}`}</p></div>
        {item.deletedAt && <span className="status off">Izbrisan</span>}
      </div>
      {shranjeno && <p className="notice">Artikel je dodan.</p>}

      <div className="cols">
        <ItemForm action={updateItem} item={item} categories={categories} />
        <aside className="stack-lg">
          {item.deletedAt ? (
            <ActionForm action={restoreItem} className="panel panel-pad stack">
              <input type="hidden" name="id" value={item.id} />
              <p className="small">Izbrisan artikel ni viden trgovcem. Zgodovina izposoj ostane.</p>
              <Submit className="btn">Obnovi artikel</Submit>
            </ActionForm>
          ) : (
            <>
              <section className="panel panel-pad stack">
                <h2 className="title">Ponudba</h2>
                <ActionForm action={setItemActive} className="stack" key={String(item.active)}>
                  <input type="hidden" name="id" value={item.id} />
                  <input type="hidden" name="active" value={item.active ? "0" : "1"} />
                  {item.active
                    ? <label className="field"><span>Razlog (vidijo ga trgovci)</span><input name="reason" placeholder="Npr. na sejmu do preklica" /></label>
                    : <p className="notice warn">Umaknjeno iz ponudbe{item.unavailableReason ? `: ${item.unavailableReason}` : ""}.</p>}
                  <Submit className="btn">{item.active ? "Umakni iz ponudbe" : "Vrni v ponudbo"}</Submit>
                </ActionForm>
              </section>

              <section className="panel panel-pad stack">
                <h2 className="title">Blokirani termini</h2>
                {itemBlocks.map((b) => (
                  <ActionForm key={b.id} action={cancelBlock} className="row between">
                    <input type="hidden" name="id" value={b.id} /><input type="hidden" name="itemId" value={item.id} />
                    <span className="small">{period(b.startDay, b.endDay)}{b.reason ? `, ${b.reason}` : ""}</span>
                    <Submit className="btn btn-sm btn-quiet">Odstrani</Submit>
                  </ActionForm>
                ))}
                <ActionForm action={addBlock} className="form-grid" resetOnOk>
                  <input type="hidden" name="itemId" value={item.id} />
                  <label className="field"><span>Od</span><input type="date" name="startDay" min={today} required /></label>
                  <label className="field"><span>Do</span><input type="date" name="endDay" min={today} required /></label>
                  <label className="field full"><span>Razlog</span><input name="reason" placeholder="Servis, dogodek Proloco" /></label>
                  <div className="full"><Submit className="btn">Blokiraj termin</Submit></div>
                </ActionForm>
              </section>

              <section className="panel panel-pad stack">
                <div className="row between"><h2 className="title">Stanje</h2>{item.condition === "service" ? <span className="status service">Na servisu</span> : <span className="status free">Pripravljeno</span>}</div>
                {open.length ? <DamageList damages={open} /> : <p className="small muted">Ni odprtih poškodb.</p>}
                {item.condition === "service"
                  ? <Link className="btn" href={`/admin/servis/${item.id}`}>Odpri servisni pregled</Link>
                  : <ActionForm action={sendToService}><input type="hidden" name="itemId" value={item.id} /><Submit className="btn">Pošlji na servis</Submit></ActionForm>}
              </section>
            </>
          )}

          <section className="panel">
            <h2 className="title" style={{ padding: "18px 20px 8px" }}>Zgodovina</h2>
            {history.length ? (
              <table className="table"><tbody>
                {history.map((l) => (
                  <tr key={l.id}>
                    <td><Link className="rowlink" href={`/admin/rezervacije/${l.id}`}>{l.company}</Link><div className="small muted">{period(l.startDay, l.endDay)}{item.type === "event" ? `, ${pieces(l.quantity)}` : ""}</div></td>
                    <td className="right"><LoanStatus loan={l} /></td>
                  </tr>
                ))}
              </tbody></table>
            ) : <p className="small muted" style={{ padding: "0 20px 20px" }}>Še brez izposoj.</p>}
          </section>

          {!item.deletedAt && (
            <ActionForm action={deleteItem} confirm={`Izbrišem ${item.name}? Odprte rezervacije se prekličejo, trgovci dobijo obvestilo.`}>
              <input type="hidden" name="id" value={item.id} />
              <Submit className="btn btn-danger btn-sm">Izbriši artikel</Submit>
            </ActionForm>
          )}
        </aside>
      </div>
    </main>
  );
}
