"use client";
import { useState } from "react";
import type { Item } from "@/db/schema";
import images from "@/lib/images.json";
import { ActionForm, Submit, type ActionState } from "./action-form";
import { Thumb } from "./thumb";

type Action = (s: ActionState, d: FormData) => Promise<ActionState>;

export function ItemForm({ action, item, categories }: { action: Action; item?: Item; categories: string[] }) {
  const [type, setType] = useState<"bike" | "event">(item?.type ?? "bike");
  const [image, setImage] = useState(item?.image ?? "");
  return (
    <ActionForm action={action} className="panel panel-pad stack-lg">
      {item && <input type="hidden" name="id" value={item.id} />}
      <div className="choice-row" role="radiogroup" aria-label="Vrsta">
        <label className="choice"><input type="radio" name="type" value="bike" checked={type === "bike"} onChange={() => setType("bike")} /><span>Testno kolo</span></label>
        <label className="choice"><input type="radio" name="type" value="event" checked={type === "event"} onChange={() => setType("event")} /><span>Oprema za dogodke</span></label>
      </div>
      <div className="form-grid">
        <label className="field full"><span>Naziv</span><input name="name" required defaultValue={item?.name} placeholder={type === "bike" ? "Spark RC World Cup" : "Šotor SCOTT 3 × 3 m"} /></label>
        <label className="field"><span>Kategorija</span><input name="category" required defaultValue={item?.category} list="categories" /><datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist></label>
        <label className="field"><span>{type === "bike" ? "Velikost" : "Mere"}</span><input name="size" defaultValue={item?.size} required={type === "bike"} /></label>
        <label className="field"><span>Šifra</span><input name="code" required defaultValue={item?.code} /><small>Enolična inventarna oznaka.</small></label>
        {type === "event"
          ? <label className="field"><span>Zaloga (kosov)</span><input name="quantity" type="number" min={0} required defaultValue={item?.quantity ?? 1} /></label>
          : <label className="field"><span>Serijska številka</span><input name="serial" defaultValue={item?.serial} /></label>}
        {type === "bike" && <>
          <label className="field"><span>Pedala</span><input name="pedals" defaultValue={item?.pedals} placeholder="Npr. Shimano XT M8100" /></label>
          <label className="field"><span>Šifra pedal</span><input name="pedalsCode" defaultValue={item?.pedalsCode} /></label>
        </>}
        <label className="field"><span>QR koda</span><input name="qrCode" defaultValue={item?.qrCode ?? ""} placeholder="Prazno: ustvari se samodejno" /><small>Vrednost, ki je natisnjena na nalepki.</small></label>
        <label className="field"><span>Lokacija</span><input name="location" defaultValue={item?.location ?? "Proloco Kranj"} /></label>
        <div className="field full">
          <span>Fotografija</span>
          <div className="row" style={{ flexWrap: "nowrap", alignItems: "stretch" }}>
            <Thumb src={image} style={{ width: 96, height: 64, flex: "none" }} />
            <div className="stack" style={{ gap: 6, flex: 1 }}>
              <select className="input" value={images.includes(image) ? image : ""} onChange={(e) => setImage(e.target.value)} aria-label="Fotografija iz kataloga">
                <option value="">Lastna povezava</option>
                {images.map((p) => <option key={p} value={p}>{p.replace(/^\/(bikes|events)\//, "").replace(/\.webp$/, "")}</option>)}
              </select>
              <input className="input" name="image" value={image} onChange={(e) => setImage(e.target.value)} placeholder="/bikes/… ali https://…" aria-label="Pot ali povezava do fotografije" />
            </div>
          </div>
        </div>
        <label className="field full"><span>Opombe</span><textarea name="notes" defaultValue={item?.notes} /></label>
      </div>
      <div className="row"><Submit>{item ? "Shrani" : "Dodaj artikel"}</Submit></div>
    </ActionForm>
  );
}
