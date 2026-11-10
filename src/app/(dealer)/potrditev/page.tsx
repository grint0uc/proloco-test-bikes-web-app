import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { availableQuantity } from "@/lib/availability";
import { dayCount, isDay } from "@/lib/dates";
import { days, money, period, pieces } from "@/lib/format";
import { CLEANING_FEE_CENTS, DAMAGE_NOTICE, FREE_TEST_DAYS, RENTAL_RATE_CENTS, rentalQuote } from "@/lib/pricing";
import { catalogData, penaltyRate } from "@/server/booking";
import { reserveAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { DeliveryFields } from "@/components/delivery-fields";
import { Thumb } from "@/components/thumb";

export const metadata = { title: "Potrditev rezervacije" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const p = await searchParams;
  const data = await catalogData();
  const from = p.od && isDay(p.od) ? p.od : data.today;
  const to = p.do && isDay(p.do) && p.do >= from ? p.do : from;
  const lines = (p.izbor ?? "").split(",").filter(Boolean).map((part) => {
    const [id, q] = part.split(":");
    const item = data.items.find((i) => i.id === id);
    return item ? { item, quantity: item.type === "bike" ? 1 : Math.max(1, Number(q) || 1) } : null;
  }).filter((l): l is NonNullable<typeof l> => !!l);
  const rate = await penaltyRate();
  const span = dayCount(from, to);
  const bikeCount = lines.filter((l) => l.item.type === "bike").length;
  const quote = rentalQuote(span, bikeCount);
  const problems = lines.filter((l) => availableQuantity(l.item, data.occupancy, data.blocks, from, to) < l.quantity);
  const back = `/?od=${from}&do=${to}`;

  return (
    <main className="page">
      <Link href={back} className="btn btn-quiet btn-sm" style={{ marginBottom: 16 }}><ArrowLeft size={15} />Nazaj na izbiro</Link>
      <div className="page-head"><div><h1 className="display">Potrditev</h1><p className="data">{period(from, to)} · {days(span)}</p></div></div>

      {!lines.length ? (
        <div className="panel empty-state"><p className="title">Izbor je prazen</p><Link className="btn btn-primary" href={back}>Izberite kolesa</Link></div>
      ) : (
        <div className="cols">
          <ActionForm action={reserveAction} className="panel panel-pad stack-lg">
            <input type="hidden" name="startDay" value={from} />
            <input type="hidden" name="endDay" value={to} />
            <input type="hidden" name="lines" value={lines.map((l) => `${l.item.id}:${l.quantity}`).join(",")} />
            <input type="hidden" name="expectedPenaltyRateCents" value={rate} />
            <section className="stack">
              <h2 className="title">Trgovina</h2>
              <div className="form-grid">
                <label className="field full"><span>Naziv trgovine</span><input name="company" required defaultValue={user.company} autoComplete="organization" /></label>
                <label className="field"><span>Kontaktna oseba</span><input name="contact" required defaultValue={user.contact} autoComplete="name" /></label>
                <label className="field"><span>Telefon</span><input name="phone" type="tel" required defaultValue={user.phone} autoComplete="tel" /></label>
                <label className="field full"><span>E-naslov za potrditev</span><input name="email" type="email" required defaultValue={user.email} autoComplete="email" /><small>Sem pošljemo potrditev in dan pred prevzemom opomnik.</small></label>
              </div>
            </section>
            <section className="stack">
              <h2 className="title">Prevzem</h2>
              <DeliveryFields defaultAddress={user.address} />
            </section>
            <label className="field"><span>Opomba za Proloco</span><textarea name="notes" maxLength={2000} placeholder="Dogovor o uri prevzema, dogodek, posebnosti" /></label>
            <label className="check">
              <input type="checkbox" name="accepted" required />
              <span className="small">
                Potrjujem rezervacijo celih dni in vračilo do konca zadnjega dne. Zamuda: {money(rate)} za kos in vsak začeti dan.
                {bikeCount > 0 && ` Kolesa vrnem očiščena, sicer se lahko zaračuna ${money(CLEANING_FEE_CENTS)} na kolo. ${DAMAGE_NOTICE}`}
                {" "}Ugotovitve ob vračilu se evidentirajo na delovnem nalogu.
              </span>
            </label>
            {problems.length > 0 && <p className="notice bad">{problems.map((l) => l.item.name).join(", ")}: v tem terminu ni na voljo. Vrnite se na izbiro in spremenite termin.</p>}
            {!rate && <p className="notice warn">Proloco še ni nastavil tarife za zamude. Rezervacija bo mogoča kmalu.</p>}
            <div className="row"><Submit disabled={problems.length > 0 || !rate}>Potrdi rezervacijo</Submit></div>
          </ActionForm>

          <aside className="panel panel-pad stack">
            <h2 className="title">Povzetek</h2>
            <div className="stack" style={{ gap: 12 }}>
              {lines.map(({ item, quantity }) => (
                <div key={item.id} className="basket-line">
                  <Thumb src={item.image} />
                  <div><b>{item.name}</b><span className="data">{item.type === "bike" ? `Vel. ${item.size} · ${item.code}` : `${pieces(quantity)} · ${item.code}`}</span></div>
                  <span />
                </div>
              ))}
            </div>
            <dl className="costs">
              <div><dt>Termin</dt><dd>{days(span)}</dd></div>
              {bikeCount > 0 && <div><dt>Brezplačni dnevi</dt><dd>{Math.min(span, FREE_TEST_DAYS)}</dd></div>}
              {bikeCount > 0 && quote.chargedDays > 0 && <div><dt>{bikeCount} × {quote.chargedDays} × {money(RENTAL_RATE_CENTS)}</dt><dd>{money(quote.cents)}</dd></div>}
              <div className="total"><dt>Izposoja z DDV</dt><dd>{money(quote.cents)}</dd></div>
            </dl>
            <p className="small muted">Poštnina se pri pošiljanju obračuna po dejanskem strošku Pošte Slovenije. V tujino ne pošiljamo.</p>
          </aside>
        </div>
      )}
    </main>
  );
}
