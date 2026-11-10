import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { login } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { Lockup } from "@/components/lockup";

export const metadata = { title: "Prijava" };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/");
  return (
    <main className="login">
      <section className="login-art" aria-hidden="true">
        <span style={{ justifySelf: "start" }}><Lockup dark height={24} /></span>
        <img className="bike" src="/bikes/spark-rc-hero.webp" alt="" />
        <div>
          <h1 className="display">Testna kolesa SCOTT</h1>
          <p className="data" style={{ marginTop: 14 }}>Za trgovce SKM · Prvi 3 dnevi brezplačno</p>
        </div>
      </section>
      <section className="login-form">
        <ActionForm action={login}>
          <div className="stack" style={{ gap: 6 }}>
            <h2 className="display-sm">Prijava</h2>
            <p className="muted">Dostop za trgovce in ekipo Proloco. Račun vam odpre Proloco.</p>
          </div>
          <label className="field"><span>E-naslov</span><input name="email" type="email" autoComplete="email" required autoFocus /></label>
          <label className="field"><span>Geslo</span><input name="password" type="password" autoComplete="current-password" required /></label>
          <Submit className="btn btn-primary btn-block">Prijava</Submit>
          <p className="small muted">Pozabljeno geslo? Pišite na <a href="mailto:info@prolocotrade.si">info@prolocotrade.si</a> in ga ponastavimo.</p>
        </ActionForm>
      </section>
    </main>
  );
}
