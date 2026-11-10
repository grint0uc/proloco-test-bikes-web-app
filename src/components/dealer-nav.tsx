"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export function DealerNav({ open }: { open: number }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  // Carry the chosen dates between the two catalogs.
  const keep = (href: string) => {
    const p = new URLSearchParams(query);
    const q = new URLSearchParams();
    for (const k of ["od", "do"]) { const v = p.get(k); if (v) q.set(k, v); }
    return q.size ? `${href}?${q}` : href;
  };
  const links = [
    { href: "/", label: "Testna kolesa" },
    { href: "/oprema", label: "Oprema za dogodke" },
    { href: "/rezervacije", label: "Moje rezervacije", count: open },
  ];
  return (
    <nav className="shell-nav" aria-label="Glavna navigacija">
      {links.map((l) => (
        <Link key={l.href} href={l.href === "/rezervacije" ? l.href : keep(l.href)} aria-current={path === l.href ? "page" : undefined}>
          {l.label}{!!l.count && <span className="count">{l.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
