"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, ChevronDown } from "lucide-react";

const LINKS = [
  { href: "/", label: "Testna kolesa" },
  { href: "/oprema", label: "Oprema za dogodke" },
  { href: "/rezervacije", label: "Moje rezervacije" },
];

/** Links on wide screens; on a phone the current section with a drop-down to switch. */
export function DealerNav({ open }: { open: number }) {
  const path = usePathname();
  const current = LINKS.find((l) => l.href === path);
  const close = () => document.getElementById("d-nav-menu")?.hidePopover();
  return (
    <>
      <nav className="d-nav" aria-label="Glavna navigacija">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}>
            {l.label}{l.href === "/rezervacije" && open > 0 && <span className="d-count" aria-label={`${open} odprtih`}>{open}</span>}
          </Link>
        ))}
      </nav>
      <nav className="d-nav-phone" aria-label="Glavna navigacija">
        <button type="button" className="d-nav-btn" popoverTarget="d-nav-menu" aria-haspopup="true">
          <span>{current?.label ?? "Meni"}</span><ChevronDown size={22} aria-hidden />
        </button>
        <div id="d-nav-menu" popover="auto" className="d-nav-menu">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={close} aria-current={path === l.href ? "page" : undefined}>
              <span>{l.label}{l.href === "/rezervacije" && open > 0 && <span className="d-count">{open}</span>}</span>
              {path === l.href && <Check size={16} strokeWidth={2.5} aria-hidden />}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
