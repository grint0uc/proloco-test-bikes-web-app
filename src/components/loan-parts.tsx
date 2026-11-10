import type { DamageSnapshot, Loan, WorkOrder, WorkOrderLine } from "@/db/schema";
import { dayKey } from "@/lib/dates";
import { money } from "@/lib/format";
import { lateDays, loanCosts } from "@/lib/pricing";

export type LoanState = "reserved" | "out" | "late" | "returned" | "cancelled";

export function loanState(loan: Pick<Loan, "status" | "endDay">, today = dayKey()): LoanState {
  return loan.status === "out" && loan.endDay < today ? "late" : loan.status;
}

const LABEL: Record<LoanState, [string, string]> = {
  reserved: ["Rezervirano", "free"],
  out: ["Na testu", "out"],
  late: ["Zamuda", "late"],
  returned: ["Vrnjeno", "taken"],
  cancelled: ["Preklicano", "off"],
};

export function LoanStatus({ loan }: { loan: Pick<Loan, "status" | "endDay"> }) {
  const [text, cls] = LABEL[loanState(loan)];
  return <span className={`status ${cls}`}>{text}</span>;
}

export function Costs({ loan }: { loan: Loan }) {
  const c = loanCosts(loan);
  const late = lateDays(loan);
  return (
    <dl className="costs">
      <div><dt>Izposoja</dt><dd>{money(c.rental)}</dd></div>
      {(c.late > 0 || loan.status === "out") && <div><dt>Zamuda{late ? ` (${late} d)` : ""}</dt><dd>{money(c.late)}</dd></div>}
      {c.cleaning > 0 && <div><dt>Čiščenje</dt><dd>{money(c.cleaning)}</dd></div>}
      {loan.deliveryMode === "post" && <div><dt>Poštnina</dt><dd>{loan.shippingFeeCents == null ? "Po strošku" : money(c.shipping)}</dd></div>}
      {c.services > 0 && <div><dt>Servis</dt><dd>{money(c.services)}</dd></div>}
      <div className="total"><dt>Skupaj z DDV</dt><dd>{money(c.total)}</dd></div>
    </dl>
  );
}

export function SnapshotNote({ snapshot }: { snapshot: DamageSnapshot | null }) {
  if (!snapshot) return null;
  if (!snapshot.damages.length) return <p className="small muted">Ob prevzemu ni bilo evidentiranih poškodb.</p>;
  return (
    <details className="small">
      <summary>Ob prevzemu potrjene poškodbe: {snapshot.damages.length}</summary>
      <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
        {snapshot.damages.map((d) => <li key={d.id}>{d.location}{d.description ? `: ${d.description}` : ""}{d.photoIds.map((p) => <a key={p} href={`/api/photos/${p}`} target="_blank" style={{ marginLeft: 6 }}>foto</a>)}</li>)}
      </ul>
    </details>
  );
}

export function WorkOrderNote({ order, lines }: { order: WorkOrder; lines: WorkOrderLine[] }) {
  return (
    <details className="small">
      <summary>Delovni nalog {order.number}</summary>
      <div className="stack" style={{ gap: 6, marginTop: 6 }}>
        <p><b>Ugotovitve ob vračilu:</b> {order.findings}</p>
        {lines.length > 0 && <ul style={{ margin: 0, paddingLeft: 18 }}>{lines.map((l) => <li key={l.id}>{l.label}: {money(l.amountCents)}</li>)}</ul>}
        {order.serviceNotes && <p>{order.serviceNotes}</p>}
      </div>
    </details>
  );
}
