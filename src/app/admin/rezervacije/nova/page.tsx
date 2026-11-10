import Link from "next/link";
import { and, eq, isNull } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { items, users } from "@/db/schema";
import { dayKey } from "@/lib/dates";
import { adminReserve } from "@/app/admin/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { DeliveryFields } from "@/components/delivery-fields";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Nova rezervacija" };

export default async function NewReservationPage() {
  const today = dayKey();
  const [dealers, fleet] = await Promise.all([
    db.select().from(users).where(and(eq(users.role, "dealer"), eq(users.active, true))).orderBy(users.company),
    db.select().from(items).where(and(isNull(items.deletedAt), eq(items.active, true))).orderBy(items.type, items.category, items.name),
  ]);
  const groups = [{ title: "Kolesa", rows: fleet.filter((i) => i.type === "bike") }, { title: "Oprema za dogodke", rows: fleet.filter((i) => i.type === "event") }];
  return (
    <main className="page stack-lg">
      <Link href="/admin/rezervacije" className="btn btn-quiet btn-sm" style={{ justifySelf: "start" }}><ArrowLeft size={15} />Rezervacije</Link>
      <div className="page-head" style={{ marginBottom: 0 }}><div><h1 className="display">Nova rezervacija</h1><p className="data">Za trgovca ali stranko brez računa</p></div></div>
      <ActionForm action={adminReserve} className="cols">
        <div className="stack-lg">
          <section className="panel panel-pad stack">
            <h2 className="title">Termin</h2>
            <div className="form-grid">
              <label className="field"><span>Prevzem</span><input type="date" name="startDay" min={today} defaultValue={today} required /></label>
              <label className="field"><span>Zadnji dan</span><input type="date" name="endDay" min={today} defaultValue={today} required /></label>
            </div>
          </section>
          {groups.map((g) => (
            <section key={g.title} className="panel">
              <h2 className="title" style={{ padding: "18px 20px 6px" }}>{g.title}</h2>
              <div className="table-wrap">
                <table className="table">
                  <tbody>
                    {g.rows.map((i) => (
                      <tr key={i.id}>
                        <td style={{ width: 36 }}><input type="checkbox" name="itemId" value={i.id} aria-label={i.name} style={{ width: 18, height: 18, accentColor: "var(--petrol)" }} /></td>
                        <td style={{ width: 80 }}><Thumb src={i.image} /></td>
                        <td><b>{i.name}</b><div className="data">{i.type === "bike" ? `${i.size} · ${i.code}` : `${i.category} · zaloga ${i.quantity}`}</div></td>
                        <td className="right">{i.type === "event" ? <input className="input" name={`q-${i.id}`} type="number" min={1} max={i.quantity} defaultValue={1} style={{ width: 80 }} aria-label={`Količina ${i.name}`} /> : i.condition === "service" ? <span className="status service">Servis</span> : null}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
        <aside className="panel panel-pad stack" style={{ position: "sticky", top: 20 }}>
          <h2 className="title">Stranka</h2>
          <label className="field"><span>Trgovec z računom</span>
            <select name="dealerId" defaultValue="">
              <option value="">Brez računa (vpišite spodaj)</option>
              {dealers.map((u) => <option key={u.id} value={u.id}>{u.company || u.email}</option>)}
            </select>
            <small>Pri trgovcu z računom se podatki prevzamejo iz računa, rezervacijo vidi v portalu.</small>
          </label>
          <label className="field"><span>Naziv stranke</span><input name="company" /></label>
          <label className="field"><span>Kontaktna oseba</span><input name="contact" /></label>
          <label className="field"><span>Telefon</span><input name="phone" type="tel" /></label>
          <label className="field"><span>E-naslov</span><input name="email" type="email" /></label>
          <DeliveryFields />
          <label className="field"><span>Opomba</span><textarea name="notes" /></label>
          <Submit>Ustvari rezervacijo</Submit>
        </aside>
      </ActionForm>
    </main>
  );
}
