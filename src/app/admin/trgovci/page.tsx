import { asc, desc } from "drizzle-orm";
import { db } from "@/db";
import { users, type User } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { createAccount, updateAccount } from "@/app/admin/actions";
import { ActionForm, Submit } from "@/components/action-form";

export const metadata = { title: "Računi" };

function Fields({ u }: { u?: User }) {
  return (
    <div className="form-grid">
      <label className="field"><span>E-naslov za prijavo</span><input name="email" type="email" required defaultValue={u?.email} /></label>
      <label className="field"><span>Vloga</span><select name="role" defaultValue={u?.role ?? "dealer"}><option value="dealer">Trgovec</option><option value="admin">Skrbnik Proloco</option></select></label>
      <label className="field"><span>Trgovina</span><input name="company" defaultValue={u?.company} /></label>
      <label className="field"><span>Kontaktna oseba</span><input name="contact" defaultValue={u?.contact} /></label>
      <label className="field"><span>Telefon</span><input name="phone" defaultValue={u?.phone} /></label>
      <label className="field"><span>Naslov</span><input name="address" defaultValue={u?.address} /></label>
    </div>
  );
}

export default async function AccountsPage() {
  const me = await requireAdmin();
  const rows = await db.select().from(users).orderBy(desc(users.active), asc(users.role), asc(users.company));
  return (
    <main className="page stack-lg">
      <div className="page-head" style={{ marginBottom: 0 }}><div><h1 className="display">Računi</h1><p className="data">Trgovci SKM in ekipa Proloco</p></div></div>
      <div className="cols">
        <div className="panel">
          {rows.map((u) => (
            <details key={u.id} style={{ borderBottom: "1px solid var(--kamen)" }}>
              <summary className="row between" style={{ padding: "14px 20px", cursor: "pointer", listStyle: "none" }}>
                <span><b>{u.company || u.email}</b><span className="small muted" style={{ marginLeft: 8 }}>{u.contact}</span><div className="small muted">{u.email}</div></span>
                <span className="row" style={{ gap: 12 }}>
                  {u.role === "admin" && <span className="status out">Skrbnik</span>}
                  {!u.active && <span className="status off">Izklopljen</span>}
                </span>
              </summary>
              <ActionForm action={updateAccount} className="stack" >
                <div style={{ padding: "0 20px 20px" }} className="stack">
                  <input type="hidden" name="id" value={u.id} />
                  <Fields u={u} />
                  <div className="form-grid">
                    <label className="field"><span>Novo geslo</span><input name="password" type="text" minLength={10} autoComplete="off" placeholder="Pustite prazno za nespremenjeno" /></label>
                    <label className="field"><span>Dostop</span><select name="active" defaultValue={u.active ? "1" : "0"} disabled={u.id === me.id}><option value="1">Aktiven</option><option value="0">Izklopljen</option></select></label>
                  </div>
                  <div><Submit className="btn">Shrani</Submit></div>
                </div>
              </ActionForm>
            </details>
          ))}
        </div>
        <ActionForm action={createAccount} className="panel panel-pad stack" resetOnOk>
          <h2 className="title">Nov račun</h2>
          <Fields />
          <label className="field"><span>Začetno geslo</span><input name="password" type="text" minLength={10} required autoComplete="off" /><small>Vsaj 10 znakov. Trgovec ga po prijavi lahko spremeni.</small></label>
          <div><Submit>Odpri račun</Submit></div>
        </ActionForm>
      </div>
    </main>
  );
}
