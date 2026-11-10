"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { money } from "@/lib/format";
import { lineAmount } from "@/lib/pricing";

type Line = { key: number; kind: string; label: string; qty: string; price: string };
const KINDS = { service: "Servis", parts: "Material", cleaning: "Čiščenje", other: "Drugo" };

export function OrderLines({ initial }: { initial: { kind: string; label: string; quantity: number; unitPriceCents: number }[] }) {
  const [lines, setLines] = useState<Line[]>(initial.map((l, i) => ({ key: i, kind: l.kind, label: l.label, qty: String(l.quantity), price: (l.unitPriceCents / 100).toFixed(2) })));
  const set = (key: number, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const cents = (l: Line) => lineAmount(Number(l.qty.replace(",", ".")) || 0, Math.round((Number(l.price.replace(",", ".")) || 0) * 100));
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th style={{ minWidth: 130 }}>Vrsta</th><th>Opis</th><th style={{ width: 90 }}>Kol.</th><th style={{ width: 120 }}>Cena (€)</th><th className="right">Znesek</th><th /></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.key}>
                <td><select className="input" name="kind" value={l.kind} onChange={(e) => set(l.key, { kind: e.target.value })} aria-label="Vrsta">{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
                <td style={{ minWidth: 200 }}><input className="input" name="label" value={l.label} onChange={(e) => set(l.key, { label: e.target.value })} required aria-label="Opis" /></td>
                <td><input className="input" name="qty" inputMode="decimal" value={l.qty} onChange={(e) => set(l.key, { qty: e.target.value })} aria-label="Količina" /></td>
                <td><input className="input" name="price" inputMode="decimal" value={l.price} onChange={(e) => set(l.key, { price: e.target.value })} aria-label="Cena" /></td>
                <td className="right num">{money(cents(l))}</td>
                <td><button type="button" className="icon-btn" aria-label="Odstrani postavko" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row between">
        <button type="button" className="btn btn-sm" onClick={() => setLines((ls) => [...ls, { key: Date.now(), kind: "service", label: "", qty: "1", price: "0.00" }])}><Plus size={14} />Dodaj postavko</button>
        <b className="num">Skupaj {money(lines.reduce((n, l) => n + cents(l), 0))}</b>
      </div>
    </div>
  );
}
