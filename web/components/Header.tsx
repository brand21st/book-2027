"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LANDS, type SiteContent, type User } from "../../api/src/types.ts";
import Icon from "./Icon";
import LogOut from "./LogOut";
import Mark from "./Mark";
import Scene from "./Scene";
import SearchBar from "./SearchBar";

/** The landing page gets the full search and landscape tabs. Every other page gets a small search button. */
export default function Header({ tabs, user, places, today }: { tabs: SiteContent["tabs"]; user: User | null; places: string[]; today: string }) {
  const home = usePathname() === "/";
  const params = useSearchParams();
  const land = LANDS.find((l) => l === params.get("land"));
  const get = (key: string) => params.get(key) ?? undefined;

  const tab = (next?: string) => {
    const q = new URLSearchParams(params);
    for (const key of ["show", "town", "min", "max"]) q.delete(key);
    if (next) q.set("land", next); else q.delete("land");
    return q.size ? `/?${q}` : "/";
  };

  return (
    <header className={home ? "top full" : "top"}>
      <div className="wrap top-in">
        <Link href="/" className="logo"><Mark />Otla</Link>
        {home && tabs.length > 0 && (
          <nav className="tabs" aria-label="Landscapes">
            <Link href={tab()} aria-current={land ? undefined : "page"}><i><Scene land="desert" seed={2} /></i>All</Link>
            {tabs.map(({ land: l, label }) => (
              <Link key={l} href={tab(l)} aria-current={l === land ? "page" : undefined}><i><Scene land={l} seed={LANDS.indexOf(l) * 3 + 1} /></i>{label}</Link>
            ))}
          </nav>
        )}
        <SearchBar key={params.toString()} places={places} today={today} land={land}
          initial={{ place: get("place"), guests: get("guests"), checkIn: get("checkIn"), checkOut: get("checkOut") }} />
        <Account user={user} />
      </div>
    </header>
  );
}

function Account({ user }: { user: User | null }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);

  return (
    <div className="account-nav" ref={box}>
      <Link href="/saved" className="quick">Saved</Link>
      <Link href={user ? "/bookings" : "/login"} className="round" aria-label={user ? "My bookings" : "Log in"}>
        {user ? <b aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</b> : <Icon name="person" size={20} />}
      </Link>
      <button type="button" className="round" ref={button} aria-label="Menu" aria-expanded={open} aria-controls="account-menu" onClick={() => setOpen(!open)}><Icon name="menu" size={20} /></button>
      <nav id="account-menu" className="menu" aria-label="Account" hidden={!open} onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
        {user ? <><Link href="/bookings">My bookings</Link><Link href="/saved">Saved stays</Link><LogOut /></>
          : <><Link href="/login">Log in</Link><Link href="/signup">Sign up</Link><Link href="/saved">Saved stays</Link></>}
      </nav>
    </div>
  );
}
