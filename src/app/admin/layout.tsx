import Link from "next/link";
import { and, eq, isNull, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { items, loans, workOrders } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { dayKey } from "@/lib/dates";
import { logout } from "@/app/actions";
import { AdminNav } from "@/components/admin-nav";

export const metadata = { title: { default: "Skrbništvo", template: "%s · Skrbništvo" } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const today = dayKey();
  const [[service], [late], [orders]] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(items).where(and(eq(items.condition, "service"), isNull(items.deletedAt))),
    db.select({ n: sql<number>`count(*)::int` }).from(loans).where(and(eq(loans.status, "out"), lt(loans.endDay, today))),
    db.select({ n: sql<number>`count(*)::int` }).from(workOrders).where(sql`${workOrders.status} <> 'completed'`),
  ]);
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link href="/admin" className="brand-marks" aria-label="Proloco Trade in SCOTT, skrbništvo">
          <img src="/brand/mark-turkiz-tight.svg" alt="" />
          <span className="rule" aria-hidden />
          <img src="/brand/scott-icon-papir.svg" alt="" />
        </Link>
        <AdminNav counts={{ late: late.n, service: service.n, orders: orders.n }} />
        <div className="side-foot">
          <Link href="/">Pogled trgovca</Link>
          <Link href="/geslo">Geslo</Link>
          <form action={logout}><button>Odjava</button></form>
          <span style={{ padding: "6px 10px" }}>{admin.email}</span>
        </div>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  );
}
