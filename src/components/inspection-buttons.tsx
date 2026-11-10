"use client";
import { usePending } from "./action-form";

export function InspectionButtons() {
  const pending = usePending();
  return (
    <div className="stack" style={{ gap: 8 }}>
      <button className="btn btn-primary" name="intent" value="complete" disabled={pending}>Zaključi in sprosti</button>
      <button className="btn" name="intent" value="save" disabled={pending}>Shrani, ostane na servisu</button>
      <p className="small muted">Za sprostitev morajo biti potrjene vse točke.</p>
    </div>
  );
}
