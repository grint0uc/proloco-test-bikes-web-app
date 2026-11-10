import { desc } from "drizzle-orm";
import { db } from "@/db";
import { apiKeys, emailLog } from "@/db/schema";
import { emailConfigured } from "@/lib/email";
import { dateTime, money } from "@/lib/format";
import { CLEANING_FEE_CENTS, FREE_TEST_DAYS, RENTAL_RATE_CENTS } from "@/lib/pricing";
import { penaltyRate } from "@/server/booking";
import { createApiKey, revokeApiKey, savePenalty } from "@/app/admin/actions";
import { ActionForm, Submit } from "@/components/action-form";

export const metadata = { title: "Nastavitve" };

export default async function SettingsPage() {
  const [rate, keys, log] = await Promise.all([
    penaltyRate(),
    db.select().from(apiKeys).orderBy(desc(apiKeys.createdAt)),
    db.select().from(emailLog).orderBy(desc(emailLog.createdAt)).limit(30),
  ]);
  const now = new Date();
  return (
    <main className="page stack-lg">
      <div className="page-head" style={{ marginBottom: 0 }}><div><h1 className="display">Nastavitve</h1></div></div>
      <div className="cols">
        <div className="stack-lg">
          <section className="panel panel-pad stack">
            <h2 className="title">Pogoji izposoje</h2>
            <ActionForm action={savePenalty} className="row" >
              <label className="field" style={{ flex: "1 1 200px" }}><span>Zamuda na kos in začeti dan (€)</span><input name="rate" inputMode="decimal" defaultValue={rate ? (rate / 100).toFixed(2) : ""} placeholder="20,00" required /></label>
              <div style={{ alignSelf: "end" }}><Submit>Shrani</Submit></div>
            </ActionForm>
            {!rate && <p className="notice warn">Dokler tarifa ni nastavljena, trgovci ne morejo rezervirati.</p>}
            <dl className="specs">
              <dt>Brezplačni dnevi</dt><dd>{FREE_TEST_DAYS}</dd>
              <dt>Izposoja od {FREE_TEST_DAYS + 1}. dne</dt><dd>{money(RENTAL_RATE_CENTS)} na kolo in dan</dd>
              <dt>Čiščenje</dt><dd>{money(CLEANING_FEE_CENTS)} za neočiščeno kolo</dd>
            </dl>
            <p className="small muted">Tarife se ob rezervaciji zapišejo na rezervacijo. Sprememba velja samo za nove rezervacije.</p>
          </section>

          <section className="panel panel-pad stack">
            <h2 className="title">API za razpoložljivost</h2>
            <p className="small muted">Trgovci lahko razpoložljivost koles berejo iz svojih sistemov: <code className="num">GET /api/v1/availability?from=2026-11-01&amp;to=2026-11-30</code> z glavo <code className="num">Authorization: Bearer &lt;ključ&gt;</code>. Omejitev: 60 zahtev na minuto.</p>
            <ActionForm action={createApiKey} className="form-grid">
              <label className="field"><span>Namen</span><input name="label" required placeholder="Kolesarna Bled, spletna trgovina" /></label>
              <label className="field"><span>Velja</span><select name="days" defaultValue="365"><option value="30">30 dni</option><option value="90">90 dni</option><option value="365">1 leto</option></select></label>
              <div className="full"><Submit className="btn">Ustvari ključ</Submit></div>
            </ActionForm>
            {keys.length > 0 && (
              <table className="table"><tbody>
                {keys.map((k) => {
                  const dead = !!k.revokedAt || k.expiresAt < now;
                  return (
                    <tr key={k.id}>
                      <td>{k.label}<div className="data">{k.prefix}…</div></td>
                      <td className="small muted">{k.lastUsedAt ? `Uporabljen ${dateTime(k.lastUsedAt)}` : "Še ni uporabljen"}</td>
                      <td className="right">{dead ? <span className="status off">{k.revokedAt ? "Preklican" : "Potekel"}</span> : (
                        <ActionForm action={revokeApiKey} confirm={`Prekličem ključ ${k.label}?`}><input type="hidden" name="id" value={k.id} /><Submit className="btn btn-sm btn-danger">Prekliči</Submit></ActionForm>
                      )}</td>
                    </tr>
                  );
                })}
              </tbody></table>
            )}
          </section>
        </div>

        <section className="panel panel-pad stack">
          <h2 className="title">E-pošta</h2>
          {emailConfigured()
            ? <p className="notice">Pošiljanje je vklopljeno prek Resend. Potrditve, preklici in opomniki dan pred prevzemom gredo trgovcu{process.env.ADMIN_NOTIFY_EMAIL ? ` in na ${process.env.ADMIN_NOTIFY_EMAIL}` : ""}.</p>
            : <p className="notice warn">Pošiljanje ni nastavljeno. V Vercelu dodajte RESEND_API_KEY in EMAIL_FROM. Rezervacije delujejo tudi brez e-pošte.</p>}
          {log.length > 0 && (
            <table className="table"><tbody>
              {log.map((e) => (
                <tr key={e.id}>
                  <td className="small">{e.subject}<div className="muted">{e.recipient}</div>{e.error && <div className="error">{e.error}</div>}</td>
                  <td className="small muted">{dateTime(e.createdAt)}</td>
                  <td><span className={`status ${e.status === "sent" ? "free" : e.status === "failed" ? "late" : "off"}`}>{e.status === "sent" ? "Poslano" : e.status === "failed" ? "Napaka" : "Ni poslano"}</span></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </section>
      </div>
    </main>
  );
}
