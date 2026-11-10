import type { Damage } from "@/db/schema";
import { dateTime } from "@/lib/format";

export function DamageList({ damages, resolvable }: { damages: Damage[]; resolvable?: boolean }) {
  return (
    <div className="stack" style={{ gap: 8 }}>
      {damages.map((d) => (
        <div key={d.id} className="damage">
          <span className={`sev ${d.severity}`}>{d.severity === "major" ? "Večja" : "Kozmetična"}</span>
          <div>
            <b className="small">{d.location}</b>
            {d.description && <p className="small">{d.description}</p>}
            <p className="small muted">{d.technicianName}, {dateTime(d.createdAt)}</p>
          </div>
          {d.photoIds.length > 0 && <div className="photos">{d.photoIds.map((p) => <a key={p} href={`/api/photos/${p}`} target="_blank"><img src={`/api/photos/${p}`} alt={`Fotografija: ${d.location}`} /></a>)}</div>}
          {resolvable && <label className="check small" style={{ gridColumn: "1 / -1" }}><input type="checkbox" name="resolve" value={d.id} /><span>Odpravljeno</span></label>}
        </div>
      ))}
    </div>
  );
}
