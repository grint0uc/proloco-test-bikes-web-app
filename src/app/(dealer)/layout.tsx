import { Suspense } from "react";
import Link from "next/link";
import { and, eq, inArray, sql } from "drizzle-orm";
import { CalendarDays, ChevronDown, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { loans } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions";
import { DealerNav } from "@/components/dealer-nav";
import { Lockup } from "@/components/lockup";

export default async function DealerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [open] = await db.select({ n: sql<number>`count(*)::int` }).from(loans).where(and(eq(loans.dealerId, user.id), inArray(loans.status, ["reserved", "out"])));
  const name = user.company || user.contact || user.email;
  const initials = name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <>
      <header className="shell-top">
        <Link href="/" className="logo" aria-label="Proloco Trade × SCOTT, testna kolesa"><Lockup /></Link>
        <Suspense><DealerNav open={open.n} /></Suspense>
        <div className="shell-user">
          <button className="account" popoverTarget="account-menu" aria-label={`Račun: ${name}`}>
            <span className="avatar" aria-hidden>{initials}</span>
            <span className="account-name">{name}</span>
            <ChevronDown size={16} aria-hidden />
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
      <footer className="footer">
        <span>Proloco Trade d.o.o., Cesta na Rupo 49, 4000 Kranj · <a href="mailto:info@prolocotrade.si">info@prolocotrade.si</a></span>
        <img className="mark" src="/brand/mark-petrol.svg" alt="" />
      </footer>
    </>
  );
}
