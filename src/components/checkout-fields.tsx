"use client";
import { useState } from "react";

/** Store details as a short summary; "Uredi" opens the fields. Opens by itself when something is missing. */
export function StoreFields({ company, contact, phone, email }: { company: string; contact: string; phone: string; email: string }) {
  const [editing, setEditing] = useState(!company || !contact || !phone || !email);
  const [v, setV] = useState({ company, contact, phone, email });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <section aria-labelledby="d-store" className="d-store">
      <div className="d-store-head">
        <h2 id="d-store">Trgovina</h2>
        {!editing && <button type="button" className="d-link" onClick={() => setEditing(true)}>Uredi</button>}
      </div>
      {editing ? (
        <div className="d-form-grid">
          <label className="d-field full">Naziv trgovine<input className="d-input" name="company" required value={v.company} onChange={set("company")} autoComplete="organization" /></label>
          <label className="d-field">Kontaktna oseba<input className="d-input" name="contact" required value={v.contact} onChange={set("contact")} autoComplete="name" /></label>
          <label className="d-field">Telefon<input className="d-input" name="phone" type="tel" required value={v.phone} onChange={set("phone")} autoComplete="tel" /></label>
          <label className="d-field full">E-naslov za potrditev<input className="d-input" name="email" type="email" required value={v.email} onChange={set("email")} autoComplete="email" /></label>
        </div>
      ) : (
        <>
          <p className="d-muted">{v.company}<br />{v.contact}, {v.phone}<br />{v.email}</p>
          {(["company", "contact", "phone", "email"] as const).map((k) => <input key={k} type="hidden" name={k} value={v[k]} />)}
        </>
      )}
    </section>
  );
}

const MODES = [
  { id: "pickup", label: "Osebno v Kranju, Cesta na Rupo 49" },
  { id: "self", label: "Lasten prevoz na lokacijo" },
  { id: "post", label: "Pošta Slovenije, poštnino obračunamo" },
] as const;

export function CheckoutDelivery({ defaultAddress = "" }: { defaultAddress?: string }) {
  const [mode, setMode] = useState<string>("pickup");
  return (
    <div className="d-stack">
      {MODES.map((m) => (
        <label key={m.id} className="d-radio">
          <input type="radio" name="deliveryMode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} />
          <span>{m.label}</span>
        </label>
      ))}
      {mode !== "pickup" && (
        <label className="d-field">{mode === "post" ? "Naslov za dostavo" : "Kam peljete kolesa"}
          <input className="d-input" name="deliveryAddress" required={mode === "post"} defaultValue={defaultAddress} placeholder="Ulica, poštna številka, kraj" autoComplete="street-address" />
        </label>
      )}
    </div>
  );
}
