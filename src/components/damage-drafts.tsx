"use client";
import { useState } from "react";
import { Camera, Plus, Trash2 } from "lucide-react";

type Draft = { key: number; photos: { id: string; url: string }[]; uploading: boolean; error: string };

/** New damage rows for the inspection form; photos upload immediately and travel as ids. */
export function DamageDrafts({ itemId }: { itemId: string }) {
  const [rows, setRows] = useState<Draft[]>([]);
  const patch = (key: number, p: Partial<Draft>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));

  async function upload(key: number, files: FileList | null) {
    if (!files?.length) return;
    patch(key, { uploading: true, error: "" });
    const row = rows.find((r) => r.key === key)!;
    const added: Draft["photos"] = [];
    for (const file of Array.from(files).slice(0, 6 - row.photos.length)) {
      const body = new FormData();
      body.set("file", file); body.set("itemId", itemId);
      const r = await fetch("/api/photos", { method: "POST", body });
      const j = (await r.json()) as { id?: string; url?: string; error?: string };
      if (!r.ok || !j.id) { patch(key, { uploading: false, error: j.error ?? "Nalaganje ni uspelo." }); return; }
      added.push({ id: j.id, url: j.url! });
    }
    setRows((r) => r.map((x) => (x.key === key ? { ...x, uploading: false, photos: [...x.photos, ...added] } : x)));
  }

  return (
    <div className="stack" style={{ gap: 10 }}>
      {rows.map((row) => (
        <div key={row.key} className="damage" style={{ gridTemplateColumns: "1fr" }}>
          <div className="form-grid">
            <label className="field"><span>Mesto poškodbe</span><input name="damageLocation" required placeholder="Npr. zgornja cev, levo" /></label>
            <label className="field"><span>Resnost</span>
              <select name="damageSeverity" defaultValue="cosmetic"><option value="cosmetic">Kozmetična</option><option value="major">Večja</option></select>
            </label>
            <label className="field full"><span>Opis</span><input name="damageDescription" placeholder="Kaj je poškodovano" /></label>
          </div>
          <input type="hidden" name="damagePhotos" value={row.photos.map((p) => p.id).join(",")} />
          <div className="photos">{row.photos.map((p) => <img key={p.id} src={p.url} alt="" />)}</div>
          <div className="row between">
            <label className="btn btn-sm">
              <Camera size={14} />{row.uploading ? "Nalagam …" : "Dodaj fotografije"}
              <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple hidden onChange={(e) => upload(row.key, e.target.files)} disabled={row.uploading || row.photos.length >= 6} />
            </label>
            <button type="button" className="btn btn-sm btn-quiet" onClick={() => setRows((r) => r.filter((x) => x.key !== row.key))}><Trash2 size={14} />Odstrani</button>
          </div>
          {row.error && <p className="small error">{row.error}</p>}
        </div>
      ))}
      <button type="button" className="btn btn-sm" style={{ justifySelf: "start" }} onClick={() => setRows((r) => [...r, { key: Date.now(), photos: [], uploading: false, error: "" }])}><Plus size={14} />Evidentiraj poškodbo</button>
    </div>
  );
}
