"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, Check, ChevronLeft, ChevronRight, Info, Minus, Plus, X } from "lucide-react";
import { availableQuantity, stockOf, type BlockRange, type Occupancy } from "@/lib/availability";
import { addDays, dayCount, weekday } from "@/lib/dates";
import { bikes as bikesLabel, dayShort, days as daysLabel, items as itemsLabel, money, pieces, shortPeriod } from "@/lib/format";
import { FREE_TEST_DAYS, RENTAL_RATE_CENTS, rentalQuote } from "@/lib/pricing";
import { cartQuery, readCart, writeCart, type Cart, type CartLine } from "@/lib/cart";
import { sortUnits, unitLabels } from "@/lib/units";
import type { CatalogItem } from "@/server/booking";

type Props = {
  type: "bike" | "event";
  items: CatalogItem[];
  occupancy: Occupancy[];
  blocks: BlockRange[];
  today: string;
  penaltyRateCents: number;
};

type Group = { key: string; name: string; category: string; image: string; units: CatalogItem[] };
type Panel = { itemId: string; mode: "add" | "edit" | "info"; edit: string | null; from: string | null; to: string | null; month: string; quantity: number };

const MAX_DAYS = 60;
const newKey = () => Math.random().toString(36).slice(2, 10);

export function Catalog({ type, items, occupancy, blocks, today, penaltyRateCents }: Props) {
  const [cart, setCart] = useState<Cart>({ lines: [] });
  const [category, setCategory] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [priceInfo, setPriceInfo] = useState(false);

  // Event gear is booked together: one range for the event, then quantities for many items.
  const [gear, setGear] = useState<{ from: string | null; to: string | null; qty: Record<string, number>; picking: boolean }>({ from: null, to: null, qty: {}, picking: false });

  useEffect(() => {
    const c = readCart();
    setCart(c);
    if (c.last && c.last.startDay >= today) setGear((g) => ({ ...g, from: c.last!.startDay, to: c.last!.endDay }));
  }, [today]);
  const save = (next: Cart) => { setCart(next); writeCart(next); };

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const labels = useMemo(() => unitLabels(items.filter((i) => i.type === "bike")), [items]);
  const groups = useMemo(() => groupItems(items, type), [items, type]);
  const groupOf = useMemo(() => {
    const all = [...groupItems(items, "bike"), ...groupItems(items, "event")];
    return new Map(all.flatMap((g) => g.units.map((u) => [u.id, g] as const)));
  }, [items]);
  const categories = [...new Set(groups.map((g) => g.category))].sort((a, b) => a.localeCompare(b, "sl"));
  const shown = groups.filter((g) => !category || g.category === category);

  const lines = cart.lines.filter((l) => byId.has(l.itemId));
  const unitLabel = (item: CatalogItem, quantity = 1) => (item.type === "bike" ? labels.get(item.id) || item.size || "Kolo" : pieces(quantity));

  // Free quantity on a day from bookings and blocks, and how much of it this cart already uses.
  const realFree = (item: CatalogItem, day: string) => availableQuantity({ ...item, deletedAt: null }, occupancy, blocks, day, day);
  const cartUse = (itemId: string, day: string, except: string | null) =>
    lines.filter((l) => l.itemId === itemId && l.key !== except && l.startDay <= day && l.endDay >= day).reduce((n, l) => n + l.quantity, 0);
  const lineOk = (l: CartLine) => {
    const item = byId.get(l.itemId);
    if (!item || l.startDay < today || l.endDay < l.startDay) return false;
    for (let d = l.startDay; d <= l.endDay; d = addDays(d, 1)) if (realFree(item, d) - cartUse(l.itemId, d, l.key) < l.quantity) return false;
    return true;
  };
  const fee = (l: CartLine) => (byId.get(l.itemId)?.type === "bike" ? rentalQuote(dayCount(l.startDay, l.endDay)).cents : 0);
  const total = lines.reduce((n, l) => n + fee(l), 0);
  const badLines = lines.filter((l) => !lineOk(l));
  const canCheckout = lines.length > 0 && badLines.length === 0 && penaltyRateCents > 0;
  const checkoutHref = `/potrditev?izbor=${cartQuery(lines)}`;
  const bikeLines = lines.filter((l) => byId.get(l.itemId)?.type === "bike").length;
  const countLabel = bikeLines === lines.length ? bikesLabel(lines.length) : itemsLabel(lines.length);

  const sortedLines = (filter: (l: CartLine) => boolean) => lines.filter(filter).sort((a, b) => a.startDay.localeCompare(b.startDay));
  const remove = (key: string) => save({ ...cart, lines: cart.lines.filter((l) => l.key !== key) });
  const lastRange = cart.last && cart.last.startDay >= today ? cart.last : null;

  const gearRange = gear.from && gear.to ? { from: gear.from, to: gear.to } : null;
  const gearFree = (item: CatalogItem) => {
    if (!gearRange) return 0;
    const own = lines.filter((l) => l.itemId === item.id).map((l) => ({ itemId: l.itemId, startDay: l.startDay, endDay: l.endDay, quantity: l.quantity }));
    return availableQuantity({ ...item, deletedAt: null }, [...occupancy, ...own], blocks, gearRange.from, gearRange.to);
  };
  const gearQty = (item: CatalogItem) => Math.min(gear.qty[item.id] ?? 0, gearFree(item));
  const gearPicked = type === "event" ? items.filter((i) => i.type === "event" && gearQty(i) > 0) : [];
  const gearCount = gearPicked.reduce((n, i) => n + gearQty(i), 0);
  const setQty = (item: CatalogItem, n: number) => setGear({ ...gear, qty: { ...gear.qty, [item.id]: Math.max(0, Math.min(n, gearFree(item))) } });
  const addGear = () => {
    if (!gearRange || !gearCount) return;
    let next = [...cart.lines];
    for (const item of gearPicked) {
      const quantity = gearQty(item);
      const same = next.find((l) => l.itemId === item.id && l.startDay === gearRange.from && l.endDay === gearRange.to);
      next = same
        ? next.map((l) => (l === same ? { ...l, quantity: l.quantity + quantity } : l))
        : [...next, { key: newKey(), itemId: item.id, quantity, startDay: gearRange.from, endDay: gearRange.to }];
    }
    save({ lines: next, last: { startDay: gearRange.from, endDay: gearRange.to } });
    setGear({ ...gear, qty: {} });
  };

  const openAdd = (item: CatalogItem) => setPanel({
    itemId: item.id, mode: "add", edit: null, quantity: 1,
    from: lastRange?.startDay ?? null, to: lastRange?.endDay ?? null,
    month: (lastRange?.startDay ?? today).slice(0, 7),
  });
  const openEdit = (l: CartLine) => setPanel({ itemId: l.itemId, mode: "edit", edit: l.key, quantity: l.quantity, from: l.startDay, to: l.endDay, month: (l.startDay < today ? today : l.startDay).slice(0, 7) });
  const openInfo = (g: Group) => {
    const own = lines.find((l) => g.units.some((u) => u.id === l.itemId));
    const unit = (own && byId.get(own.itemId)) || g.units.find((u) => u.active) || g.units[0];
    setPanel({ itemId: unit.id, mode: "info", edit: null, quantity: 1, from: null, to: null, month: today.slice(0, 7) });
  };

  const lineRow = (l: CartLine, withMark: boolean) => {
    const item = byId.get(l.itemId)!;
    const label = unitLabel(item, l.quantity);
    const ok = lineOk(l);
    return (
      <li key={l.key}>
        {withMark && <Check size={16} strokeWidth={2.5} className="ok" aria-hidden />}
        <b>{label}</b>
        <button type="button" className={`d-date${ok ? "" : " bad"}`} onClick={() => openEdit(l)}
          aria-label={`Spremeni termin za ${item.name}, ${label}: ${shortPeriod(l.startDay, l.endDay)}${ok ? "" : ", ni več na voljo"}`}>
          <CalendarDays size={14} aria-hidden />{shortPeriod(l.startDay, l.endDay)}
        </button>
        <button type="button" className="d-x" onClick={() => remove(l.key)} aria-label={`Odstrani ${item.name}, ${label}, ${shortPeriod(l.startDay, l.endDay)}`}><X size={16} /></button>
      </li>
    );
  };

  const cartGroups = [...new Set(lines.map((l) => groupOf.get(l.itemId)?.key))]
    .map((key) => [...groupOf.values()].find((g) => g.key === key))
    .filter((g): g is Group => !!g);
  const priceNote = `${daysLabel(FREE_TEST_DAYS)} brezplačno, nato ${money(RENTAL_RATE_CENTS)} na kolo na dan.`;

  return (
    <>
      <main className={`d-page${lines.length ? " has-bar" : ""}`}>
        <h1 className="d-h1">{type === "bike" ? "Testna kolesa" : "Oprema za dogodke"}</h1>
        <div className="d-layout">
          <section className="d-list" aria-label={type === "bike" ? "Kolesa" : "Oprema"}>
            {type === "event" && (
              <div className="d-gearbar">
                <button type="button" className="d-date big" onClick={() => setGear({ ...gear, picking: true })} aria-label={`Termin dogodka: ${gearRange ? shortPeriod(gearRange.from, gearRange.to) : "ni izbran"}. Spremeni`}>
                  <CalendarDays size={18} aria-hidden />{gearRange ? shortPeriod(gearRange.from, gearRange.to) : "Izberite termin dogodka"}
                </button>
                <button type="button" className="d-primary" disabled={!gearCount} onClick={addGear}>{gearCount ? `Dodaj v rezervacijo (${pieces(gearCount)})` : "Dodaj v rezervacijo"}</button>
              </div>
            )}
            {categories.length > 1 && (
              <div className="d-filter" role="group" aria-label="Kategorija">
                <button type="button" className="d-chip" aria-pressed={!category} onClick={() => setCategory("")}>Vse</button>
                {categories.map((c) => <button type="button" key={c} className="d-chip" aria-pressed={category === c} onClick={() => setCategory(c === category ? "" : c)}>{c}</button>)}
              </div>
            )}
            {shown.map((g) => {
              const off = g.units.every((u) => !u.active);
              const own = sortedLines((l) => g.units.some((u) => u.id === l.itemId));
              return (
                <article key={g.key} className={`d-card${off ? " off" : ""}`}>
                  <div className="d-img"><img src={g.image || "/brand/mark-petrol.svg"} alt="" loading="lazy" /></div>
                  <div className="d-name">
                    <h2>{g.name}</h2>
                    <p>{type === "bike" ? g.category : [g.category, pieces(stockOf(g.units[0]))].filter(Boolean).join(", ")}</p>
                  </div>
                  <div className="d-actions">
                    {type === "bike" ? (
                      <div className="d-sizes" role="group" aria-label={`Velikost za ${g.name}`}>
                        {g.units.map((u) => {
                          const has = lines.some((l) => l.itemId === u.id);
                          const label = unitLabel(u);
                          return (
                            <button key={u.id} type="button" className="d-size" aria-pressed={has} disabled={!u.active}
                              title={!u.active ? u.unavailableReason || "Začasno ni v ponudbi" : undefined}
                              aria-label={`Velikost ${label}${!u.active ? ", ni v ponudbi" : has ? ", v rezervaciji" : ""}, izberi termin`}
                              onClick={() => openAdd(u)}>{label}</button>
                          );
                        })}
                      </div>
                    ) : (() => {
                      const item = g.units[0];
                      const free = gearFree(item);
                      const n = gearQty(item);
                      return (
                        <div className="d-gear">
                          <span className={`d-free${gearRange && !free ? " none" : ""}`}>{!gearRange ? "Izberite termin" : free ? `${free} od ${stockOf(item)} prostih` : "V terminu zasedeno"}</span>
                          <div className="d-qty" role="group" aria-label={`Količina za ${g.name}`}>
                            <button type="button" aria-label="Manj" disabled={n <= 0} onClick={() => setQty(item, n - 1)}><Minus size={16} /></button>
                            <output aria-live="polite">{n}</output>
                            <button type="button" aria-label="Več" disabled={!gearRange || n >= free} onClick={() => setQty(item, n + 1)}><Plus size={16} /></button>
                          </div>
                        </div>
                      );
                    })()}
                    <button type="button" className="d-icon" onClick={() => openInfo(g)} title="Razpoložljivost in podrobnosti" aria-label={`Razpoložljivost in podrobnosti: ${g.name}`}><Info size={22} /></button>
                  </div>
                  {own.length > 0 && <ul className="d-lines" aria-label={`V rezervaciji: ${g.name}`}>{own.map((l) => lineRow(l, true))}</ul>}
                </article>
              );
            })}
            {!shown.length && <p className="d-empty">{groups.length ? "V tej kategoriji ni ničesar." : "Ta del ponudbe še ni vpisan."}</p>}
          </section>

          <aside className="d-cart" aria-labelledby="d-cart-title">
            <h2 id="d-cart-title">Vaša rezervacija</h2>
            {lines.length ? (
              <ul className="d-cart-groups">
                {cartGroups.map((g) => (
                  <li key={g.key}>
                    <b>{g.name}</b>
                    <ul aria-label={`Termini za ${g.name}`}>{sortedLines((l) => g.units.some((u) => u.id === l.itemId)).map((l) => lineRow(l, false))}</ul>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="d-muted">{type === "bike" ? "Izberite velikost pri kolesu." : "Izberite opremo."}</p>
            )}
            <div className="d-total-wrap">
              <div className="d-total">
                <span className="d-total-label">Izposoja
                  <button type="button" className="d-icon sm" aria-label="Kako se obračuna izposoja" aria-expanded={priceInfo} onClick={() => setPriceInfo(!priceInfo)}><Info size={18} /></button>
                </span>
                <span>{money(total)}</span>
              </div>
              {priceInfo && <p className="d-note" role="note">{priceNote}</p>}
            </div>
            {badLines.length > 0 && <p className="d-warn">Nekateri termini niso več na voljo. Spremenite jih ali jih odstranite.</p>}
            {!penaltyRateCents && <p className="d-warn">Rezervacije bodo mogoče, ko Proloco nastavi tarifo za zamude.</p>}
            <Link href={canCheckout ? checkoutHref : "#"} className="d-primary" aria-disabled={!canCheckout} onClick={(e) => { if (!canCheckout) e.preventDefault(); }}>Nadaljuj</Link>
          </aside>
        </div>
      </main>

      {lines.length > 0 && (
        <div className="d-bar">
          {priceInfo && <p className="d-note d-bar-note" role="note">{priceNote}</p>}
          <div className="d-bar-text">
            <b>{countLabel}</b>
            <span>Izposoja {money(total)}
              <button type="button" className="d-icon sm" aria-label="Kako se obračuna izposoja" aria-expanded={priceInfo} onClick={() => setPriceInfo(!priceInfo)}><Info size={17} /></button>
            </span>
          </div>
          <Link href={canCheckout ? checkoutHref : "#"} className="d-primary" aria-disabled={!canCheckout} onClick={(e) => { if (!canCheckout) e.preventDefault(); }}>Nadaljuj</Link>
        </div>
      )}

      <RangePanel open={gear.picking} today={today} from={gear.from} to={gear.to}
        onClose={() => setGear((g) => ({ ...g, picking: false }))}
        onConfirm={(from, to) => setGear((g) => ({ ...g, from, to, picking: false }))} />
      <CalendarPanel
        panel={panel} setPanel={setPanel} today={today} byId={byId} groups={groups} groupOf={groupOf}
        unitLabel={unitLabel} realFree={realFree} cartUse={cartUse}
        onConfirm={(p) => {
          const line: CartLine = { key: p.edit ?? newKey(), itemId: p.itemId, quantity: p.quantity, startDay: p.from!, endDay: p.to! };
          const next = p.edit ? cart.lines.map((l) => (l.key === p.edit ? line : l)) : [...cart.lines, line];
          save({ lines: next, last: { startDay: line.startDay, endDay: line.endDay } });
          setPanel(null);
        }}
      />
    </>
  );
}

function groupItems(items: CatalogItem[], type: "bike" | "event"): Group[] {
  const ofType = items.filter((i) => i.type === type);
  if (type === "event") return ofType.map((i) => ({ key: i.id, name: i.name, category: i.category, image: i.image, units: [i] }));
  const byName = new Map<string, CatalogItem[]>();
  for (const i of ofType) byName.set(i.name, [...(byName.get(i.name) ?? []), i]);
  return [...byName.entries()].map(([name, units]) => {
    const sorted = sortUnits(units);
    return { key: `bike:${name}`, name, category: sorted[0].category, image: sorted.find((u) => u.image)?.image ?? "", units: sorted };
  });
}

function CalendarPanel({ panel, setPanel, today, byId, groups, groupOf, unitLabel, realFree, cartUse, onConfirm }: {
  panel: Panel | null;
  setPanel: (p: Panel | null) => void;
  today: string;
  byId: Map<string, CatalogItem>;
  groups: Group[];
  groupOf: Map<string, Group>;
  unitLabel: (item: CatalogItem, quantity?: number) => string;
  realFree: (item: CatalogItem, day: string) => number;
  cartUse: (itemId: string, day: string, except: string | null) => number;
  onConfirm: (p: Panel) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (panel && !d.open) d.showModal();
    if (!panel && d.open) d.close();
  }, [panel]);

  const item = panel ? byId.get(panel.itemId) : undefined;
  const group = item ? groupOf.get(item.id) : undefined;
  if (!panel || !item || !group) return <dialog ref={ref} className="d-panel" onClose={() => setPanel(null)} />;

  const bike = item.type === "bike";
  const qty = panel.quantity;
  const kindOf = (day: string) => {
    if (day < today) return "past";
    const real = realFree(item, day);
    if (real < qty) return "busy";
    if (real - cartUse(item.id, day, panel.edit) < qty) return "taken";
    const { from, to } = panel;
    if (from && (to ? day >= from && day <= to : day === from)) return day === from || day === to ? "end" : "sel";
    return "free";
  };
  const SAID: Record<string, string> = { free: "prosto", sel: "izbrano", end: "izbrano", busy: "zasedeno", taken: "že v vaši rezervaciji", past: "preteklo" };

  const first = `${panel.month}-01`;
  const lead = weekday(first);
  const monthDays: string[] = [];
  for (let d = first; d.slice(0, 7) === panel.month; d = addDays(d, 1)) monthDays.push(d);
  const shiftMonth = (n: number) => {
    const d = new Date(`${first}T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + n);
    setPanel({ ...panel, month: d.toISOString().slice(0, 7) });
  };
  // First tap sets the start, the second the end; a tap before the start begins again.
  const pick = (day: string) => {
    const { from, to } = panel;
    setPanel(!from || to || day < from ? { ...panel, from: day, to: null } : { ...panel, to: day });
  };

  const { from, to } = panel;
  const complete = !!from && !!to;
  let clash = false;
  if (complete) for (let d = from!; d <= to!; d = addDays(d, 1)) { const k = kindOf(d); if (k === "past" || k === "busy" || k === "taken") { clash = true; break; } }
  const span = complete ? dayCount(from!, to!) : 0;
  const tooLong = span > MAX_DAYS;
  const blocked = !complete || clash || tooLong;
  const quote = rentalQuote(span);
  const note = !from ? "Izberite prvi dan."
    : !to ? `Prvi dan ${dayShort(from)} Izberite zadnji dan ali isti dan še enkrat.`
    : clash ? (bike ? "Kolo v izbranem terminu ni na voljo. Izberite drug termin." : "V izbranem terminu ni dovolj prostih kosov.")
    : tooLong ? `Rezervacija lahko traja največ ${MAX_DAYS} dni.`
    : `${shortPeriod(from, to)}, ${daysLabel(span)}, ${bike ? `izposoja ${quote.cents ? money(quote.cents) : "brezplačno"}` : pieces(qty)}`;
  const title = panel.mode === "info" ? "Razpoložljivost" : panel.mode === "edit" ? "Spremenite termin" : "Izberite termin";
  const monthName = new Intl.DateTimeFormat("sl-SI", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T12:00:00Z`));
  const specs: [string, string][] = bike
    ? [["Šifra", item.code], ["Serijska št.", item.serial || "Ni vpisana"], ["Velikost", item.size], ["Kategorija", item.category], ["Pedala", item.pedals || "Ni vpisano"], ["Šifra pedal", item.pedalsCode || "Ni vpisana"]]
    : [["Šifra", item.code], ["Kategorija", item.category], ["Mere", item.size || "Ni vpisano"], ["Zaloga", pieces(stockOf(item))]];
  const stock = stockOf(item);

  return (
    <dialog ref={ref} className="d-panel" aria-labelledby="d-panel-title" onClose={() => setPanel(null)}
      onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="d-panel-body">
        <div className="d-panel-head">
          <h2 id="d-panel-title">{title}</h2>
          <button type="button" className="d-icon close" aria-label="Zapri" onClick={() => ref.current?.close()}><X size={22} /></button>
        </div>
        <label className="d-field">{bike ? "Model" : "Artikel"}
          <select className="d-select" value={group.key} onChange={(e) => {
            const g = groups.find((x) => x.key === e.target.value);
            if (!g) return;
            const unit = g.units.find((u) => u.active) || g.units[0];
            setPanel({ ...panel, itemId: unit.id, mode: panel.mode === "edit" ? "add" : panel.mode, edit: null, quantity: 1 });
          }}>
            {groups.map((g) => <option key={g.key} value={g.key}>{g.name}</option>)}
          </select>
        </label>
        {bike ? (
          <div className="d-field" role="group" aria-label="Velikost">
            <span>Velikost</span>
            <div className="d-sizes wrap">
              {group.units.map((u) => (
                <button key={u.id} type="button" className="d-size" aria-pressed={u.id === item.id} onClick={() => setPanel({ ...panel, itemId: u.id })}>{unitLabel(u)}</button>
              ))}
            </div>
          </div>
        ) : (
          <div className="d-field" role="group" aria-label="Količina">
            <span>Količina</span>
            <div className="d-qty">
              <button type="button" aria-label="Manj" disabled={qty <= 1} onClick={() => setPanel({ ...panel, quantity: qty - 1 })}><Minus size={16} /></button>
              <output aria-live="polite">{qty}</output>
              <button type="button" aria-label="Več" disabled={qty >= stock} onClick={() => setPanel({ ...panel, quantity: qty + 1 })}><Plus size={16} /></button>
              <span className="d-muted">od {pieces(stock)}</span>
            </div>
          </div>
        )}
        {!item.active && <p className="d-warn">{item.unavailableReason || "Začasno ni v ponudbi."}</p>}
        <div className="d-month">
          <div className="d-month-head">
            <button type="button" className="d-icon" aria-label="Prejšnji mesec" disabled={panel.month <= today.slice(0, 7)} onClick={() => shiftMonth(-1)}><ChevronLeft size={20} /></button>
            <span>{monthName}</span>
            <button type="button" className="d-icon" aria-label="Naslednji mesec" onClick={() => shiftMonth(1)}><ChevronRight size={20} /></button>
          </div>
          <div className="d-week" aria-hidden><span>P</span><span>T</span><span>S</span><span>Č</span><span>P</span><span>S</span><span>N</span></div>
          <ol className="d-days" aria-label={`${monthName}, ${group.name}${bike ? `, velikost ${unitLabel(item)}` : ""}`}>
            {Array.from({ length: lead }, (_, i) => <li key={`lead-${i}`} aria-hidden />)}
            {monthDays.map((day) => {
              const kind = kindOf(day);
              const off = kind === "past" || kind === "busy" || kind === "taken";
              return (
                <li key={day}>
                  <button type="button" className={`d-day ${kind}`} disabled={off} onClick={() => pick(day)}
                    aria-label={`${Number(day.slice(8))}. ${monthName.split(" ")[0]}, ${SAID[kind]}`}>{Number(day.slice(8))}</button>
                </li>
              );
            })}
          </ol>
          <ul className="d-legend" aria-label="Legenda">
            <li><i className="free" aria-hidden />Prosto</li>
            <li><i className="busy" aria-hidden />Zasedeno</li>
            <li><i className="sel" aria-hidden />Izbrano</li>
            <li><i className="taken" aria-hidden />Že v rezervaciji</li>
          </ul>
        </div>
        <dl className="d-specs">{specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      </div>
      <div className="d-panel-foot">
        <p aria-live="polite" className={clash || tooLong ? "d-warn" : "d-muted"}>{note}</p>
        <button type="button" className="d-primary" disabled={blocked} onClick={() => onConfirm(panel)}>{panel.mode === "edit" ? "Shrani termin" : "Dodaj v rezervacijo"}</button>
      </div>
    </dialog>
  );
}

/** Range picker for event gear: one range for the whole event, before any item is chosen. */
function RangePanel({ open, today, from: initialFrom, to: initialTo, onClose, onConfirm }: {
  open: boolean; today: string; from: string | null; to: string | null;
  onClose: () => void; onConfirm: (from: string, to: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [from, setFrom] = useState<string | null>(initialFrom);
  const [to, setTo] = useState<string | null>(initialTo);
  const [month, setMonth] = useState((initialFrom ?? today).slice(0, 7));
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setFrom(initialFrom); setTo(initialTo); setMonth((initialFrom ?? today).slice(0, 7)); d.showModal(); }
    if (!open && d.open) d.close();
  }, [open, initialFrom, initialTo, today]);

  const first = `${month}-01`;
  const lead = weekday(first);
  const monthDays: string[] = [];
  for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) monthDays.push(d);
  const shift = (n: number) => { const d = new Date(`${first}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const pick = (day: string) => { if (!from || to || day < from) { setFrom(day); setTo(null); } else setTo(day); };
  const monthName = new Intl.DateTimeFormat("sl-SI", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T12:00:00Z`));
  const span = from && to ? dayCount(from, to) : 0;
  const tooLong = span > MAX_DAYS;
  const note = !from ? "Izberite prvi dan dogodka." : !to ? `Prvi dan ${dayShort(from)} Izberite zadnji dan ali isti dan še enkrat.`
    : tooLong ? `Rezervacija lahko traja največ ${MAX_DAYS} dni.` : `${shortPeriod(from, to)}, ${daysLabel(span)}. Prosti kosi se prikažejo pri vsakem artiklu.`;

  return (
    <dialog ref={ref} className="d-panel" aria-labelledby="d-range-title" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="d-panel-body">
        <div className="d-panel-head">
          <h2 id="d-range-title">Termin dogodka</h2>
          <button type="button" className="d-icon close" aria-label="Zapri" onClick={() => ref.current?.close()}><X size={22} /></button>
        </div>
        <div className="d-month">
          <div className="d-month-head">
            <button type="button" className="d-icon" aria-label="Prejšnji mesec" disabled={month <= today.slice(0, 7)} onClick={() => shift(-1)}><ChevronLeft size={20} /></button>
            <span>{monthName}</span>
            <button type="button" className="d-icon" aria-label="Naslednji mesec" onClick={() => shift(1)}><ChevronRight size={20} /></button>
          </div>
          <div className="d-week" aria-hidden><span>P</span><span>T</span><span>S</span><span>Č</span><span>P</span><span>S</span><span>N</span></div>
          <ol className="d-days" aria-label={monthName}>
            {Array.from({ length: lead }, (_, i) => <li key={`lead-${i}`} aria-hidden />)}
            {monthDays.map((day) => {
              const inSel = from && (to ? day >= from && day <= to : day === from);
              const kind = day < today ? "past" : inSel ? (day === from || day === to ? "end" : "sel") : "free";
              return (
                <li key={day}>
                  <button type="button" className={`d-day ${kind}`} disabled={kind === "past"} onClick={() => pick(day)}
                    aria-label={`${Number(day.slice(8))}. ${monthName.split(" ")[0]}${inSel ? ", izbrano" : ""}`}>{Number(day.slice(8))}</button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
      <div className="d-panel-foot">
        <p aria-live="polite" className={tooLong ? "d-warn" : "d-muted"}>{note}</p>
        <button type="button" className="d-primary" disabled={!from || !to || tooLong} onClick={() => from && to && onConfirm(from, to)}>Potrdi termin</button>
      </div>
    </dialog>
  );
}
