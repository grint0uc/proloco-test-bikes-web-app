"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Info, Minus, Plus, Search, X } from "lucide-react";
import { availableQuantity, stockOf, type BlockRange, type Occupancy } from "@/lib/availability";
import { addDays, dayCount, weekday } from "@/lib/dates";
import { bikes as bikesLabel, dayLong, dayShort, days as daysLabel, money, period, pieces } from "@/lib/format";
import { FREE_TEST_DAYS, RENTAL_RATE_CENTS, rentalQuote } from "@/lib/pricing";
import type { CatalogItem } from "@/server/booking";
import { Thumb } from "./thumb";

type Props = {
  type: "bike" | "event";
  items: CatalogItem[];
  occupancy: Occupancy[];
  blocks: BlockRange[];
  today: string;
  from: string;
  to: string;
  penaltyRateCents: number;
};

const STRIP_DAYS = 14;
const STORE = "plc-izbor";
type Selection = Record<string, number>;

function readSelection(): Selection {
  try { return JSON.parse(localStorage.getItem(STORE) || "{}") as Selection; } catch { return {}; }
}
function writeSelection(s: Selection) {
  try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* private mode: selection lives in memory only */ }
}

export function Catalog({ type, items, occupancy, blocks, today, from: initialFrom, to: initialTo, penaltyRateCents }: Props) {
  const router = useRouter();
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [selection, setSelection] = useState<Selection>({});
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<CatalogItem | null>(null);

  useEffect(() => { setSelection(readSelection()); }, []);
  const updateSelection = (next: Selection) => { setSelection(next); writeSelection(next); };

  const rangeOk = from >= today && to >= from;
  const span = rangeOk ? dayCount(from, to) : 0;
  const setRange = (f: string, t: string) => {
    setFrom(f); setTo(t);
    router.replace(`?od=${f}&do=${t}`, { scroll: false });
  };

  const free = (item: CatalogItem, f = from, t = to) => availableQuantity({ ...item, deletedAt: null }, occupancy, blocks, f, t);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const ofType = items.filter((i) => i.type === type);
  const categories = [...new Set(ofType.map((i) => i.category))].sort((a, b) => a.localeCompare(b, "sl"));
  const q = query.trim().toLowerCase();
  const shown = ofType
    .filter((i) => !category || i.category === category)
    .filter((i) => !q || `${i.name} ${i.size} ${i.category}`.toLowerCase().includes(q));

  const chosen = Object.entries(selection).map(([id, n]) => ({ item: byId.get(id), n })).filter((l): l is { item: CatalogItem; n: number } => !!l.item);
  const bikeCount = chosen.filter((l) => l.item.type === "bike").length;
  const conflicts = chosen.filter((l) => !rangeOk || free(l.item) < l.n);
  const quote = rentalQuote(span, bikeCount);
  const checkoutHref = `/potrditev?od=${from}&do=${to}&izbor=${chosen.map((l) => `${l.item.id}:${l.n}`).join(",")}`;
  const canCheckout = chosen.length > 0 && conflicts.length === 0 && rangeOk && penaltyRateCents > 0;

  const toggle = (item: CatalogItem) => {
    const next = { ...selection };
    if (next[item.id]) delete next[item.id]; else next[item.id] = 1;
    updateSelection(next);
  };
  const setQty = (item: CatalogItem, n: number) => updateSelection({ ...selection, [item.id]: Math.max(1, n) });

  const heading = type === "bike" ? "Testna kolesa" : "Oprema za dogodke";
  const stockLine = type === "bike" ? bikesLabel(ofType.length) : `${ofType.length} artiklov, ${pieces(ofType.reduce((n, i) => n + stockOf(i), 0))}`;

  return (
    <>
      <div className="dateband" role="group" aria-label="Termin testa">
        <label><span>Prevzem</span><input type="date" value={from} min={today} onChange={(e) => { const f = e.target.value; if (f) setRange(f, to < f ? f : to); }} /></label>
        <ArrowRight size={18} aria-hidden style={{ marginTop: 14, opacity: 0.6 }} />
        <label><span>Zadnji dan</span><input type="date" value={to} min={from} onChange={(e) => e.target.value && setRange(from, e.target.value)} /></label>
        <div className="span" aria-live="polite">
          {rangeOk ? daysLabel(span) : <span className="error">Preverite datume</span>}
          <small>{rangeOk ? (span <= FREE_TEST_DAYS ? "Brezplačen test" : `${FREE_TEST_DAYS} dni brezplačno, nato ${money(RENTAL_RATE_CENTS)} na dan`) : "Prevzem od danes naprej"}</small>
        </div>
      </div>

      <main className={`page${chosen.length ? " has-bar" : ""}`}>
        <div className="catalog-layout">
          <div>
            <div className="page-head">
              <div>
                <h1 className="display">{heading}</h1>
                <p className="data">{stockLine}</p>
              </div>
            </div>

            <div className="toolbar">
              <label className="search">
                <Search size={16} aria-hidden />
                <input className="input" type="search" placeholder={type === "bike" ? "Model ali velikost" : "Šotor, zastava, lok"} value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Iskanje" />
              </label>
              <div className="chips" role="group" aria-label="Kategorija">
                <button type="button" className="chip" aria-pressed={!category} onClick={() => setCategory("")}>Vse</button>
                {categories.map((c) => <button type="button" key={c} className="chip" aria-pressed={category === c} onClick={() => setCategory(c === category ? "" : c)}>{c}</button>)}
              </div>
            </div>

            {shown.length ? (
              <div className="grid">
                {shown.map((item) => (
                  <ItemCard key={item.id} item={item} from={from} to={to} rangeOk={rangeOk} today={today}
                    free={free(item)} stock={stockOf(item)} selected={selection[item.id]}
                    occupancy={occupancy} blocks={blocks}
                    onToggle={() => toggle(item)} onQty={(n) => setQty(item, n)} onInfo={() => setDetail(item)} />
                ))}
              </div>
            ) : (
              <div className="panel empty-state">
                <p className="title">Ni zadetkov</p>
                <p className="muted">{ofType.length ? "Spremenite iskanje ali izberite drugo kategorijo." : "Ta del ponudbe še ni vpisan."}</p>
                {(q || category) && <button className="btn" onClick={() => { setQuery(""); setCategory(""); }}>Počisti filtre</button>}
              </div>
            )}
          </div>

          <aside className="basket" aria-label="Izbrano">
            <div className="row between"><h2 className="title">Izbrano</h2><span className="data">{chosen.length ? pieces(chosen.reduce((n, l) => n + l.n, 0)) : ""}</span></div>
            {chosen.length ? (
              <div className="basket-items">
                {chosen.map(({ item, n }) => {
                  const bad = !rangeOk || free(item) < n;
                  return (
                    <div key={item.id} className={`basket-line${bad ? " bad" : ""}`}>
                      <Thumb src={item.image} />
                      <div><b>{item.name}</b><span className="data">{item.type === "bike" ? item.size : pieces(n)}{bad ? " · ni na voljo" : ""}</span></div>
                      <button className="icon-btn" aria-label={`Odstrani ${item.name}`} onClick={() => toggle(item)}><X size={15} /></button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="empty">Izberite kolesa ali opremo. Izbor ostane shranjen, ko preklopite med kolesi in opremo.</p>
            )}
            <dl>
              <div><dt>Termin</dt><dd>{rangeOk ? period(from, to) : "Ni veljaven"}</dd></div>
              {bikeCount > 0 && <div><dt>Izposoja koles</dt><dd>{quote.cents ? money(quote.cents) : "Brezplačno"}</dd></div>}
              <div><dt>Zamuda</dt><dd>{penaltyRateCents ? `${money(penaltyRateCents)} na kos in dan` : "Tarifa ni nastavljena"}</dd></div>
            </dl>
            {conflicts.length > 0 && <p className="notice bad">Nekateri artikli v tem terminu niso na voljo. Spremenite datume ali jih odstranite.</p>}
            {!penaltyRateCents && <p className="notice warn">Rezervacije bodo mogoče, ko Proloco nastavi tarifo za zamude.</p>}
            <Link href={canCheckout ? checkoutHref : "#"} className="btn btn-primary btn-block" aria-disabled={!canCheckout} onClick={(e) => { if (!canCheckout) e.preventDefault(); }}>
              Nadaljuj na potrditev <ArrowRight size={16} />
            </Link>
          </aside>
        </div>
      </main>

      {chosen.length > 0 && (
        <div className="mobile-bar">
          <div><b>Izbrano: {chosen.length}</b><small>{rangeOk ? period(from, to) : "Preverite datume"}{conflicts.length ? " · ni na voljo" : ""}</small></div>
          <Link href={canCheckout ? checkoutHref : "#"} className="btn btn-primary" aria-disabled={!canCheckout} onClick={(e) => { if (!canCheckout) e.preventDefault(); }}>Nadaljuj <ArrowRight size={16} /></Link>
        </div>
      )}

      <ItemSheet item={detail} onClose={() => setDetail(null)} today={today} from={from} to={to}
        occupancy={occupancy} blocks={blocks} selected={detail ? !!selection[detail.id] : false}
        onPick={(f, t) => setRange(f, t)} onToggle={() => detail && toggle(detail)} />
    </>
  );
}

function Strip({ item, start, from, to, occupancy, blocks }: { item: CatalogItem; start: string; from: string; to: string; occupancy: Occupancy[]; blocks: BlockRange[] }) {
  const stock = stockOf(item);
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="strip" aria-hidden="true">
        {Array.from({ length: STRIP_DAYS }, (_, i) => {
          const day = addDays(start, i);
          const n = availableQuantity({ ...item, deletedAt: null }, occupancy, blocks, day, day);
          const cls = [n === 0 ? "busy" : n < stock ? "part" : "", day >= from && day <= to ? "pick" : "", weekday(day) > 4 ? "wknd" : ""].join(" ");
          return <i key={day} className={cls} title={`${dayShort(day)}: ${n === 0 ? "zasedeno" : item.type === "event" ? `${n} prostih` : "prosto"}`}>{Number(day.slice(8))}</i>;
        })}
      </div>
      <div className="strip-legend"><span>{dayShort(start)}</span><span>{dayShort(addDays(start, STRIP_DAYS - 1))}</span></div>
    </div>
  );
}

function ItemCard(props: {
  item: CatalogItem; from: string; to: string; rangeOk: boolean; today: string; free: number; stock: number; selected?: number;
  occupancy: Occupancy[]; blocks: BlockRange[]; onToggle: () => void; onQty: (n: number) => void; onInfo: () => void;
}) {
  const { item, free, stock, selected, rangeOk } = props;
  const available = rangeOk && free > 0;
  const status = !item.active ? { cls: "off", text: "Začasno ni v ponudbi" }
    : !rangeOk ? { cls: "off", text: "Izberite termin" }
    : free === 0 ? { cls: "taken", text: "V terminu zasedeno" }
    : item.type === "event" ? { cls: "free", text: `${free} od ${stock} prostih` }
    : { cls: "free", text: "Prosto v terminu" };
  const stripStart = props.from >= props.today ? props.from : props.today;
  return (
    <article className={`card${selected ? " selected" : ""}${available || selected ? "" : " unavailable"}`}>
      <div className="card-img">
        {selected ? <span className="sel" aria-hidden><Check size={15} /></span> : null}
        <img src={item.image || "/brand/mark-petrol.svg"} alt="" loading="lazy" />
        <button className="icon-btn info" onClick={props.onInfo} aria-label={`Podrobnosti in koledar: ${item.name}`} title="Podrobnosti"><Info size={18} /></button>
      </div>
      <div className="card-body">
        <h3 className="title">{item.name}</h3>
        <p className="data">{[item.category, item.type === "bike" ? `Vel. ${item.size}` : item.size].filter((v) => v && v !== "—").join(" · ")}</p>
        <Strip item={item} start={stripStart} from={props.from} to={props.to} occupancy={props.occupancy} blocks={props.blocks} />
        <div className="card-foot">
          <span className={`status ${status.cls}`}>{status.text}</span>
          {item.type === "event" && selected ? (
            <div className="row" style={{ gap: 6 }}>
              <div className="qty">
                <button aria-label="Manj" onClick={() => (selected > 1 ? props.onQty(selected - 1) : props.onToggle())}><Minus size={14} /></button>
                <output aria-live="polite">{selected}</output>
                <button aria-label="Več" disabled={selected >= free} onClick={() => props.onQty(selected + 1)}><Plus size={14} /></button>
              </div>
            </div>
          ) : (
            <button className={`btn btn-sm${selected ? "" : " btn-primary"}`} disabled={!selected && !available} onClick={props.onToggle} aria-pressed={!!selected}>
              {selected ? <><Check size={14} />Izbrano</> : <><Plus size={14} />Izberi</>}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function ItemSheet({ item, onClose, today, from, to, occupancy, blocks, selected, onPick, onToggle }: {
  item: CatalogItem | null; onClose: () => void; today: string; from: string; to: string; occupancy: Occupancy[]; blocks: BlockRange[];
  selected: boolean; onPick: (from: string, to: string) => void; onToggle: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState(from.slice(0, 7));
  const [anchor, setAnchor] = useState<string | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (item && !d.open) { d.showModal(); setMonth(from.slice(0, 7)); setAnchor(null); }
    if (!item && d.open) d.close();
  }, [item, from]);
  if (!item) return <dialog ref={ref} className="sheet" onClose={onClose} />;

  const first = `${month}-01`;
  const lead = weekday(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
  const shift = (n: number) => { const d = new Date(`${first}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); setMonth(d.toISOString().slice(0, 7)); };
  const freeOn = (day: string) => availableQuantity({ ...item, deletedAt: null }, occupancy, blocks, day, day);
  const pick = (day: string) => {
    if (!anchor || day < anchor) { setAnchor(day); onPick(day, day); } else { onPick(anchor, day); setAnchor(null); }
  };
  const freeInRange = availableQuantity({ ...item, deletedAt: null }, occupancy, blocks, from, to);
  const specs: [string, string][] = item.type === "bike"
    ? [["Šifra", item.code], ["Serijska št.", item.serial || "Ni vpisana"], ["Velikost", item.size], ["Kategorija", item.category], ["Pedala", item.pedals || "Ni vpisano"], ["Šifra pedal", item.pedalsCode || "Ni vpisana"]]
    : [["Šifra", item.code], ["Kategorija", item.category], ["Mere", item.size || "Ni vpisano"], ["Zaloga", pieces(stockOf(item))]];

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }} aria-labelledby="sheet-title">
      <div className="sheet-head"><button className="icon-btn" onClick={() => ref.current?.close()} aria-label="Zapri"><X size={20} /></button></div>
      <div className="sheet-img"><img src={item.image || "/brand/mark-petrol.svg"} alt={item.name} /></div>
      <div className="sheet-body">
        <div className="stack" style={{ gap: 8 }}>
          <h2 id="sheet-title" className="display-sm">{item.name}</h2>
          {!item.active && item.unavailableReason && <p className="notice warn">{item.unavailableReason}</p>}
        </div>
        <dl className="specs">{specs.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <div className="month">
          <div className="month-head">
            <b>{new Intl.DateTimeFormat("sl-SI", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T12:00:00Z`))}</b>
            <div className="row" style={{ gap: 2 }}>
              <button className="icon-btn" aria-label="Prejšnji mesec" onClick={() => shift(-1)} disabled={month <= today.slice(0, 7)}><ChevronLeft size={18} /></button>
              <button className="icon-btn" aria-label="Naslednji mesec" onClick={() => shift(1)}><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="month-grid">
            {["PON", "TOR", "SRE", "ČET", "PET", "SOB", "NED"].map((d) => <span key={d}>{d}</span>)}
            {cells.map((day) => {
              const n = freeOn(day), past = day < today;
              const cls = [day.slice(0, 7) !== month ? "other" : "", n === 0 && !past ? "busy" : "", day >= from && day <= to ? "pick" : "", day === today ? "today" : ""].join(" ");
              return <button key={day} className={cls} disabled={past || n === 0} onClick={() => pick(day)} aria-label={`${dayLong(day)}: ${past ? "preteklost" : n === 0 ? "zasedeno" : "prosto"}`}>{Number(day.slice(8))}</button>;
            })}
          </div>
          <p className="small muted">{anchor ? "Izberite še zadnji dan testa." : "Kliknite prvi in zadnji dan. Za enodnevni test kliknite isti dan dvakrat."}</p>
        </div>
        <div className="row between">
          <span className={`status ${freeInRange ? "free" : "taken"}`}>{period(from, to)}: {freeInRange ? "prosto" : "zasedeno"}</span>
          <button className={`btn${selected ? "" : " btn-primary"}`} disabled={!selected && !freeInRange} onClick={onToggle}>{selected ? <><Check size={16} />Izbrano</> : <><Plus size={16} />Izberi</>}</button>
        </div>
      </div>
    </dialog>
  );
}
