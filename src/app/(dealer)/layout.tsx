import { Suspense } from "react";
import Link from "next/link";
import { and, eq, inArray, sql } from "drizzle-orm";
import { CalendarDays, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { loans } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions";
import { DealerNav } from "@/components/dealer-nav";
import "./dealer.css";

export default async function DealerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [open] = await db.select({ n: sql<number>`count(*)::int` }).from(loans).where(and(eq(loans.dealerId, user.id), inArray(loans.status, ["reserved", "out"])));
  const name = user.company || user.contact || user.email;
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <>
      <header className="d-top">
        <Link href="/" className="d-brand" aria-label="Proloco Trade in SCOTT, testna kolesa">
          <img src="/brand/mark-turkiz-tight.svg" alt="" />
          <span className="d-rule" aria-hidden />
          <img src="/brand/scott-icon-papir.svg" alt="" />
        </Link>
        <Suspense><DealerNav open={open.n} /></Suspense>
        <div className="d-account">
          <button className="d-account-btn" popoverTarget="account-menu" aria-label={`Meni in račun: ${name}`}>
            <span className="d-avatar" aria-hidden>{initials}</span>
            <span className="d-account-name">{name}</span>
          </button>
          <div id="account-menu" popover="auto" className="menu">
            <div className="menu-head"><b>{name}</b><span>{user.email}</span></div>
            {user.role === "admin" && <Link href="/admin"><ShieldCheck size={16} />Skrbništvo</Link>}
            <Link href="/rezervacije"><CalendarDays size={16} />Moje rezervacije</Link>
            <Link href="/geslo"><KeyRound size={16} />Račun in geslo</Link>
            <form action={logout}><button><LogOut size={16} />Odjava</button></form>
          </div>
        </div>
      </header>
      {children}
      <footer className="d-footer">
        <span>Proloco Trade d.o.o., Cesta na Rupo 49, 4000 Kranj</span>
        <a href="mailto:info@prolocotrade.si">info@prolocotrade.si</a>
      </footer>
    </>
  );
}
