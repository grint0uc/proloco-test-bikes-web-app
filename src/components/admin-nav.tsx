"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bike, CalendarRange, ClipboardList, LayoutGrid, QrCode, Settings, Users, Wrench } from "lucide-react";

export function AdminNav({ counts }: { counts: { late: number; service: number; orders: number } }) {
  const path = usePathname();
  const links = [
    { href: "/admin", label: "Danes", icon: LayoutGrid, exact: true, count: counts.late },
    { href: "/admin/rezervacije", label: "Rezervacije", icon: CalendarRange },
    { href: "/admin/artikli", label: "Artikli", icon: Bike },
    { href: "/admin/servis", label: "Servis", icon: Wrench, count: counts.service },
    { href: "/admin/nalogi", label: "Delovni nalogi", icon: ClipboardList, count: counts.orders },
    { href: "/admin/trgovci", label: "Računi", icon: Users },
    { href: "/admin/qr", label: "QR nalepke", icon: QrCode },
    { href: "/admin/nastavitve", label: "Nastavitve", icon: Settings },
  ];
  return (
    <nav aria-label="Skrbništvo">
      {links.map(({ href, label, icon: Icon, exact, count }) => {
        const active = exact ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            <Icon size={17} aria-hidden />{label}{!!count && <span className="count">{count}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
