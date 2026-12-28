"use client";

import { useEffect, useRef, useState } from "react";
import { plural, shortDate } from "@/lib/format";
import Calendar from "./Calendar";
import Icon from "./Icon";

interface Props { places: string[]; today: string; land?: string; initial: { place?: string; guests?: string; checkIn?: string; checkOut?: string } }
type Panel = "where" | "when" | "who";
const MAX_GUESTS = 8;

/**
 * Submits as a plain GET form, so every search is a link that can be shared.
 * On phones, and on pages other than the landing page, it starts as one small button.
 */
export default function SearchBar({ places, today, land, initial }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const mini = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState<Panel | null>(null);
  const [unfolded, setUnfolded] = useState(false);
  const [place, setPlace] = useState(initial.place ?? "");
  const [filter, setFilter] = useState("");
  const [checkIn, setCheckIn] = useState(initial.checkIn ?? "");
  const [checkOut, setCheckOut] = useState(initial.checkOut ?? "");
  const [guests, setGuests] = useState(Math.min(Math.max(Math.trunc(Number(initial.guests)) || 0, 0), MAX_GUESTS));

  useEffect(() => {
    if (!open && !unfolded) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(null); setUnfolded(false); } };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(null);
      if (open) box.current?.querySelector<HTMLElement>(`[aria-controls="search-${open}"]`)?.focus();
      else { setUnfolded(false); mini.current?.focus(); }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open, unfolded]);

  const tab = (id: Panel, label: string, value: string) => (
    <button type="button" className="seg" aria-expanded={open === id} aria-controls={`search-${id}`} onClick={() => setOpen(open === id ? null : id)}>
      <span>{label}</span><strong>{value}</strong>
    </button>
  );
  const matches = places.filter((p) => p.toLowerCase().includes(filter.trim().toLowerCase()));
  const choose = (next: string) => { setPlace(next); setFilter(""); setOpen("when"); };
  const complete = checkIn && checkOut;

  const when = complete ? `${shortDate(checkIn)} to ${shortDate(checkOut)}` : checkIn ? `From ${shortDate(checkIn)}` : "";
  const who = guests ? plural(guests, "guest") : "";

  return (
    <div ref={box} className={unfolded ? "finder unfolded" : "finder"}>
    <button type="button" ref={mini} className="mini" aria-expanded={unfolded} aria-controls="search-form" onClick={() => { setUnfolded(!unfolded); setOpen(unfolded ? null : "where"); }}>
      <span>{place || "Anywhere"}</span><span>{when || "Any dates"}</span><span>{who || "Guests"}</span><i><Icon name="search" size={14} /></i>
    </button>
    <form id="search-form" className="search" action="/" method="get" role="search" onSubmit={() => setOpen(null)}>
      {Object.entries({ land, place, checkIn: complete && checkIn, checkOut: complete && checkOut, guests: guests || "" })
        .map(([name, value]) => value ? <input key={name} type="hidden" name={name} value={value} /> : null)}
      {tab("where", "Where", place || "Choose a state")}
      {tab("when", "When", when || "Add dates")}
      {tab("who", "Who", who || "Add guests")}
      <button className="go" aria-label="Search"><Icon name="search" size={16} /><span>Search</span></button>

      {open === "where" && (
        <div className="search-panel" id="search-where">
          <label>Find a state<input type="text" autoFocus value={filter} onChange={(e) => setFilter(e.target.value)} onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); if (matches[0]) choose(matches[0]); }
          }} /></label>
          <div className="choices">
            {!filter && <button type="button" aria-pressed={!place} onClick={() => choose("")}>Anywhere</button>}
            {matches.map((p) => <button key={p} type="button" aria-pressed={p === place} onClick={() => choose(p)}>{p}</button>)}
          </div>
          {matches.length === 0 && <p className="quiet">No stays there yet. Try another state.</p>}
        </div>
      )}
      {open === "when" && (
        <div className="search-panel dates" id="search-when">
          <Calendar months={2} today={today} booked={[]} checkIn={checkIn} checkOut={checkOut} onChange={(a, b) => { setCheckIn(a); setCheckOut(b); if (b) setOpen("who"); }} />
          {checkIn && <button type="button" className="link" onClick={() => { setCheckIn(""); setCheckOut(""); }}>Clear dates</button>}
        </div>
      )}
      {open === "who" && (
        <div className="search-panel people" id="search-who">
          <span>Guests</span>
          <div className="stepper">
            <button type="button" aria-label="One guest fewer" disabled={guests === 0} onClick={() => setGuests(guests - 1)}>−</button>
            <output aria-live="polite">{guests || "Any"}</output>
            <button type="button" aria-label="One guest more" disabled={guests === MAX_GUESTS} onClick={() => setGuests(guests + 1)}>+</button>
          </div>
        </div>
      )}
    </form>
    </div>
  );
}
