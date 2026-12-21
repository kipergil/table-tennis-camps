"use client";

import { useEffect, useState } from "react";

type Item = { key: string; href: string; label: string };

/** The main menu. On phones it folds behind a Menu button; on wider screens the button is hidden by CSS. */
export function NavMenu({ items, active }: { items: Item[]; active: string | null }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
        <span>Menu</span>
      </button>
      <ul className={`menu${open ? " is-open" : ""}`} id="site-menu">
        {items.map((n) => (
          <li key={n.key}>
            <a href={n.href} data-nav={n.key} aria-current={active === n.key ? "page" : undefined}>{n.label}</a>
          </li>
        ))}
      </ul>
    </>
  );
}
