import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { availableQuantity, type Occupancy } from "@/lib/availability";
import { dayCount, isDay } from "@/lib/dates";
import { money, pieces, weekPeriod } from "@/lib/format";
import { CLEANING_FEE_CENTS, DAMAGE_NOTICE, rentalQuote } from "@/lib/pricing";
import { sizeRank, unitLabels } from "@/lib/units";
import { catalogData, penaltyRate } from "@/server/booking";
import { reserveAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { CheckoutDelivery, StoreFields } from "@/components/checkout-fields";

export const metadata = { title: "Potrditev rezervacije" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireUser();
  const p = await searchParams;
  const [data, rate] = await Promise.all([catalogData(), penaltyRate()]);
  const labels = unitLabels(data.items.filter((i) => i.type === "bike"));

  const lines = (p.izbor ?? "").split(",").filter(Boolean).slice(0, 40).map((part) => {
    const [id, q, startDay, endDay] = part.split(":");
    const item = data.items.find((i) => i.id === id);
    if (!item || !isDay(startDay) || !isDay(endDay) || endDay < startDay) return null;
    return { item, quantity: item.type === "bike" ? 1 : Math.max(1, Number(q) || 1), startDay, endDay };
  }).filter((l): l is NonNullable<typeof l> => !!l);

  // Same check as the booking itself: earlier lines count against later ones.
  const taken: Occupancy[] = [...data.occupancy];
  const problems = new Set<number>();
  lines.forEach((l, i) => {
    if (l.startDay < data.today || availableQuantity(l.item, taken, data.blocks, l.startDay, l.endDay) < l.quantity) problems.add(i);
    taken.push({ itemId: l.item.id, startDay: l.startDay, endDay: l.endDay, quantity: l.quantity });
  });
  const total = lines.reduce((n, l) => n + (l.item.type === "bike" ? rentalQuote(dayCount(l.startDay, l.endDay)).cents : 0), 0);
  const hasBikes = lines.some((l) => l.item.type === "bike");

  const groups = [...new Set(lines.map((l) => l.item.name))].map((name) => ({
    name,
    rows: lines.map((l, i) => ({ ...l, i })).filter((l) => l.item.name === name)
      .sort((a, b) => a.startDay.localeCompare(b.startDay) || sizeRank(a.item.size) - sizeRank(b.item.size)),
  }));

  return (
    <main className="d-check">
      <Link href="/" className="d-back"><ChevronLeft size={20} aria-hidden />Nazaj na izbiro</Link>
      <h1 className="d-h1">Potrdite rezervacijo</h1>

      {!lines.length ? (
        <div className="d-stack">
          <p>Izbor je prazen.</p>
          <Link className="d-primary" href="/">Izberite kolesa</Link>
        </div>
      ) : (
        <ActionForm action={reserveAction} className="d-check-form">
          <input type="hidden" name="lines" value={lines.map((l) => `${l.item.id}:${l.quantity}:${l.startDay}:${l.endDay}`).join(",")} />
          <input type="hidden" name="expectedPenaltyRateCents" value={rate} />

          <section aria-label="Povzetek" className="d-summary">
            {groups.map((g) => (
              <div key={g.name}>
                <b>{g.name}</b>
                {g.rows.map((l) => (
                  <span key={l.i} className={problems.has(l.i) ? "bad" : undefined}>
                    <span className="u">{l.item.type === "bike" ? labels.get(l.item.id) || l.item.size : pieces(l.quantity)}</span>
                    {weekPeriod(l.startDay, l.endDay)}{problems.has(l.i) ? ", ni več na voljo" : ""}
                  </span>
                ))}
              </div>
            ))}
          </section>

          <StoreFields company={user.company} contact={user.contact} phone={user.phone} email={user.email} />

          <fieldset className="d-fieldset">
            <legend>Prevzem</legend>
            <CheckoutDelivery defaultAddress={user.address} />
          </fieldset>

          <label className="d-field">Opomba za Proloco
            <textarea className="d-input" name="notes" maxLength={2000} rows={3} placeholder="Ura prevzema, dogodek, posebnosti" />
          </label>

          <label className="d-terms">
            <input type="checkbox" name="accepted" required />
            <span>
              Strinjam se s pogoji izposoje: vračilo do konca zadnjega dne, zamuda {money(rate)} za kos in vsak začeti dan.
              {hasBikes && ` Kolesa vrnem očiščena, sicer se lahko zaračuna ${money(CLEANING_FEE_CENTS)} na kolo. ${DAMAGE_NOTICE}`}
            </span>
          </label>

          {problems.size > 0 && <p className="d-warn">Nekateri termini niso več na voljo. Vrnite se na izbiro in jih spremenite.</p>}
          {!rate && <p className="d-warn">Proloco še ni nastavil tarife za zamude. Rezervacija bo mogoča kmalu.</p>}

          <div className="d-check-foot">
            <div className="d-total"><span>Izposoja</span><span>{money(total)}</span></div>
            <Submit className="d-primary" disabled={problems.size > 0 || !rate}>Rezerviraj</Submit>
          </div>
          <p className="d-muted d-small">Poštnino pri pošiljanju obračunamo po dejanskem strošku Pošte Slovenije. V tujino ne pošiljamo.</p>
        </ActionForm>
      )}
    </main>
  );
}
