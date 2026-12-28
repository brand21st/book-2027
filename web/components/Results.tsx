"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ListingCard } from "../../api/src/types.ts";
import { extras, filterUrl, matching, sorted, types, type Filters } from "@/lib/filters";
import { plural, rupees } from "@/lib/format";
import FilterPanel from "./FilterPanel";
import Icon from "./Icon";
import SortSelect from "./SortSelect";
import StayRow from "./StayRow";

const PAGE = 10;
const none = { has: [], type: [], town: "", min: null, max: null } satisfies Omit<Filters, "sort">;

/** Search results with filters that apply at once. `search` is what the API was asked for. */
export default function Results({ stays, search, initial, where, dates }: { stays: ListingCard[]; search: string; initial: Filters; where: string; dates: string }) {
  const [filters, setFilters] = useState(initial);
  const [shown, setShown] = useState(PAGE);
  const sheet = useRef<HTMLDialogElement>(null);
  const change = (next: Partial<Filters>) => { setFilters((f) => ({ ...f, ...next })); setShown(PAGE); };
  const clear = () => change(none);

  // Waits a moment so that dragging a slider doesn't rewrite the address on every step.
  useEffect(() => {
    if (filters === initial) return;
    const url = filterUrl(search, filters);
    const timer = setTimeout(() => window.history.replaceState(null, "", url), 250);
    return () => clearTimeout(timer);
  }, [filters, search, initial]);

  const found = sorted(matching(stays, filters), filters.sort);
  const rows = found.slice(0, shown);
  const list = useGlide(rows.map((s) => s.slug).join());
  const trip = new URLSearchParams([...new URLSearchParams(search)].filter(([k]) => ["checkIn", "checkOut", "guests"].includes(k))).toString();

  const chips = [
    ...(filters.min !== null || filters.max !== null ? [{
      id: "price", off: { min: null, max: null },
      label: filters.min === null ? `Up to ${rupees(filters.max!)}` : filters.max === null ? `From ${rupees(filters.min)}` : `${rupees(filters.min)} to ${rupees(filters.max)}`,
    }] : []),
    ...filters.has.map((id) => ({ id, label: extras.find((o) => o.id === id)!.label, off: { has: filters.has.filter((x) => x !== id) } })),
    ...filters.type.map((id) => ({ id, label: types.find((o) => o.id === id)!.label, off: { type: filters.type.filter((x) => x !== id) } })),
    ...(filters.town ? [{ id: "town", label: filters.town, off: { town: "" } }] : []),
  ];
  const panel = <FilterPanel stays={stays} filters={filters} change={change} />;

  return (
    <div className="wrap results" id="stays">
      {stays.length > 0 && (
        <aside className="f-rail" aria-label="Filters">
          <div className="f-head"><h2>Filters</h2>{chips.length > 0 && <button type="button" className="link" onClick={clear}>Clear all</button>}</div>
          {panel}
        </aside>
      )}
      <div className="r-list">
        <div className="row">
          <div>
            <h1><span className="r-count" key={found.length}>{found.length}</span> {found.length === 1 ? "stay" : "stays"}{where && ` in ${where}`}</h1>
            <p className="quiet">{dates}Prices are before cleaning and service fees.</p>
          </div>
          <SortSelect value={filters.sort} onChange={(sort) => change({ sort })} />
        </div>
        <p className="hide" role="status">{plural(found.length, "stay")} found</p>
        <div className="r-chips">
          {stays.length > 0 && <button type="button" className="f-open" onClick={() => sheet.current?.showModal()}>Filters{chips.length > 0 && <b>{chips.length}</b>}</button>}
          {chips.map((c) => <button key={c.id} type="button" className="chip" aria-label={`Remove filter: ${c.label}`} onClick={() => change(c.off)}>{c.label}<span aria-hidden="true">×</span></button>)}
          {search && <Link className="r-over" href="/?sort=featured">Clear search</Link>}
        </div>

        {stays.length === 0 && <p className="notice">Nothing matches that search. Try other dates, fewer guests or a different landscape.</p>}
        {stays.length > 0 && found.length === 0 && (
          <div className="r-none"><h2>No stays match all of those filters</h2><p className="quiet">Take one off above, or start again with all {stays.length}.</p><button type="button" className="button" onClick={clear}>Clear filters</button></div>
        )}
        <div className="r-rows" ref={list}>{rows.map((s, i) => <StayRow key={s.slug} stay={s} trip={trip} order={i % PAGE} />)}</div>
        {found.length > shown && (
          <div className="more">
            <p className="quiet">Showing {shown} of {found.length}</p>
            <button type="button" className="button" onClick={() => setShown(shown + PAGE)}>Show more stays</button>
          </div>
        )}
      </div>

      <dialog ref={sheet} className="f-sheet" aria-label="Filters" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="f-inner">
          <div className="f-head"><h2>Filters</h2>{chips.length > 0 && <button type="button" className="link" onClick={clear}>Clear all</button>}</div>
          <div className="f-scroll">{panel}</div>
          <button type="button" className="button" onClick={() => sheet.current?.close()}>{found.length ? `Show ${plural(found.length, "stay")}` : "Close"}</button>
        </div>
      </dialog>
    </div>
  );
}

/** When the order changes, rows slide from where they were to where they are now. */
function useGlide(order: string) {
  const list = useRef<HTMLDivElement>(null);
  const before = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = new Map<string, number>();
    for (const row of list.current?.children ?? []) {
      if (!(row instanceof HTMLElement)) continue;
      const slug = row.dataset.slug!, top = row.offsetTop, old = before.current.get(slug);
      now.set(slug, top);
      if (calm || old === undefined || old === top) continue;
      // Rows arriving from far away only travel a short distance, so nothing flies across the page.
      const by = Math.max(-320, Math.min(320, old - top));
      row.animate([{ transform: `translateY(${by}px)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    before.current = now;
  }, [order]);
  return list;
}
