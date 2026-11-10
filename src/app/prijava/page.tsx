import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { login } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";

export const metadata = { title: "Prijava" };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/");
  return (
    <main className="login">
      <section className="login-art" aria-hidden="true">
        <img src="/brand/proloco-papir.svg" alt="" style={{ height: 24, width: "auto" }} />
        <div style={{ position: "relative", zIndex: 1 }}>
          <h1 className="display">Testna kolesa SCOTT</h1>
          <p className="data" style={{ marginTop: 14 }}>Za trgovce SKM · Prvi 3 dnevi brezplačno</p>
        </div>
        <img className="bike" src="/bikes/spark-rc-hero.webp" alt="" />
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
