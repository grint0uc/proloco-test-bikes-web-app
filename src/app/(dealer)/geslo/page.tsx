import { requireUser } from "@/lib/auth";
import { changePassword } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";

export const metadata = { title: "Račun" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <main className="page">
      <div className="page-head"><div><h1 className="display">Račun</h1><p className="data">{user.email}</p></div></div>
      <div className="cols">
        <ActionForm action={changePassword} className="panel panel-pad stack" resetOnOk>
          <h2 className="title">Spremeni geslo</h2>
          <label className="field"><span>Trenutno geslo</span><input name="current" type="password" autoComplete="current-password" required /></label>
          <label className="field"><span>Novo geslo</span><input name="next" type="password" autoComplete="new-password" minLength={10} required /><small>Vsaj 10 znakov.</small></label>
          <div><Submit>Shrani geslo</Submit></div>
        </ActionForm>
        <section className="panel panel-pad stack">
          <h2 className="title">Podatki trgovine</h2>
          <dl className="specs">
            <dt>Trgovina</dt><dd>{user.company || "Ni vpisano"}</dd>
            <dt>Kontakt</dt><dd>{user.contact || "Ni vpisano"}</dd>
            <dt>Telefon</dt><dd>{user.phone || "Ni vpisano"}</dd>
          </dl>
          <p className="small muted">Podatke posodobite ob naslednji rezervaciji ali pišite na info@prolocotrade.si.</p>
        </section>
      </div>
    </main>
  );
}
