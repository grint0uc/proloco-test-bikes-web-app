import { Suspense } from "react";
import Link from "next/link";
import { and, eq, inArray, sql } from "drizzle-orm";
import { LogOut, ShieldCheck } from "lucide-react";
import { db } from "@/db";
import { loans } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { logout } from "@/app/actions";
import { DealerNav } from "@/components/dealer-nav";

export default async function DealerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [open] = await db.select({ n: sql<number>`count(*)::int` }).from(loans).where(and(eq(loans.dealerId, user.id), inArray(loans.status, ["reserved", "out"])));
  return (
    <>
      <header className="shell-top">
        <Link href="/" className="logo" aria-label="Proloco Trade, testna kolesa"><img src="/brand/proloco-petrol.svg" alt="Proloco Trade" /></Link>
        <Suspense><DealerNav open={open.n} /></Suspense>
        <div className="shell-user">
          {user.role === "admin" && <Link className="btn btn-sm" href="/admin"><ShieldCheck size={15} />Skrbništvo</Link>}
          <div className="who"><b>{user.company || user.contact || user.email}</b><span>{user.email}</span></div>
          <Link className="avatar" href="/geslo" aria-label="Račun in geslo" title="Račun in geslo">{(user.contact || user.email).slice(0, 1).toUpperCase()}</Link>
          <form action={logout}><button className="icon-btn" aria-label="Odjava" title="Odjava"><LogOut size={17} /></button></form>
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
