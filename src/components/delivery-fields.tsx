"use client";
import { useState } from "react";

const MODES = [
  { id: "pickup", label: "Osebni prevzem v Kranju" },
  { id: "self", label: "Lasten prevoz" },
  { id: "post", label: "Pošta Slovenije" },
] as const;

export function DeliveryFields({ defaultAddress = "" }: { defaultAddress?: string }) {
  const [mode, setMode] = useState<string>("pickup");
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="choice-row" role="radiogroup" aria-label="Način prevzema">
        {MODES.map((m) => (
          <label key={m.id} className="choice">
            <input type="radio" name="deliveryMode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} />
            <span>{m.label}</span>
          </label>
        ))}
      </div>
      {mode === "pickup" && <p className="small muted">Proloco Trade, Cesta na Rupo 49, 4000 Kranj.</p>}
      {mode !== "pickup" && (
        <label className="field">
          <span>{mode === "post" ? "Naslov za dostavo" : "Kam peljete kolesa"}</span>
          <input name="deliveryAddress" required={mode === "post"} defaultValue={defaultAddress} placeholder="Ulica, poštna številka, kraj" autoComplete="street-address" />
          {mode === "post" && <small>Samo Slovenija. Poštnino po dejanskem strošku vpiše Proloco.</small>}
        </label>
      )}
    </div>
  );
}
