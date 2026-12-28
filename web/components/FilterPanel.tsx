"use client";

import { useId, useState, type CSSProperties } from "react";
import type { ListingCard } from "../../api/src/types.ts";
import { extras, matching, types, type Filters, type Option } from "@/lib/filters";
import { rupees } from "@/lib/format";
import Icon from "./Icon";

const STEP = 100;
const BARS = 16;
const TOWNS = 6;

interface Props { stays: ListingCard[]; filters: Filters; change: (next: Partial<Filters>) => void }

export default function FilterPanel({ stays, filters, change }: Props) {
  return (
    <>
      <Price stays={stays} filters={filters} change={change} />
      <Ticks title="Good to have" options={extras} chosen={filters.has} onChange={(has) => change({ has })}
        count={(o) => matching(stays, filters).filter(o.test).length} />
      <Ticks title="Type of place" options={types} chosen={filters.type} onChange={(type) => change({ type })}
        count={(o) => matching(stays, filters, "type").filter(o.test).length} />
      <Towns stays={stays} filters={filters} change={change} />
    </>
  );
}

function Ticks({ title, options, chosen, count, onChange }: { title: string; options: Option[]; chosen: string[]; count: (o: Option) => number; onChange: (next: string[]) => void }) {
  return (
    <fieldset className="f-group">
      <legend>{title}</legend>
      {options.map((o) => {
        const on = chosen.includes(o.id), n = count(o);
        return (
          <label key={o.id} className={n || on ? "f-pick" : "f-pick none"}>
            <input type="checkbox" checked={on} disabled={!n && !on} onChange={() => onChange(on ? chosen.filter((id) => id !== o.id) : [...chosen, o.id])} />
            <i aria-hidden="true"><Icon name="check" size={14} /></i>
            <span>{o.label}</span><small>{n}</small>
          </label>
        );
      })}
    </fieldset>
  );
}

function Towns({ stays, filters, change }: Props) {
  const name = useId();
  const [find, setFind] = useState("");
  const [all, setAll] = useState(false);
  const towns = [...new Set(stays.map((s) => s.place))].sort();
  if (towns.length < 2) return null;

  const open = matching(stays, filters, "town");
  const found = towns.filter((t) => t.toLowerCase().includes(find.trim().toLowerCase()));
  const shown = all || find ? found : found.filter((t, i) => i < TOWNS || t === filters.town);
  const pick = (town: string, label: string, n: number) => (
    <label key={town} className={n || filters.town === town ? "f-pick" : "f-pick none"}>
      <input type="radio" name={name} checked={filters.town === town} disabled={!n && filters.town !== town} onChange={() => change({ town })} />
      <i className="dot" aria-hidden="true" />
      <span>{label}</span><small>{n}</small>
    </label>
  );
  return (
    <fieldset className="f-group">
      <legend>Town</legend>
      {towns.length > TOWNS && (
        <div className="f-find"><Icon name="search" size={16} /><input type="search" aria-label="Find a town" placeholder="Find a town" value={find} onChange={(e) => setFind(e.target.value)} /></div>
      )}
      {!find && pick("", "Any town", open.length)}
      {shown.map((t) => pick(t, t, open.filter((s) => s.place === t).length))}
      {found.length === 0 && <p className="quiet">No stays in a town by that name.</p>}
      {!find && towns.length > TOWNS && <button type="button" className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer towns" : `Show all ${towns.length} towns`}</button>}
    </fieldset>
  );
}

/** Two sliders over a small chart of how many stays there are at each price. */
function Price({ stays, filters, change }: Props) {
  const prices = stays.map((s) => s.price);
  const low = Math.floor(Math.min(...prices) / STEP) * STEP, high = Math.ceil(Math.max(...prices) / STEP) * STEP;
  if (!stays.length || high - low < STEP * 2) return null;

  const max = Math.min(Math.max(filters.max ?? high, low + STEP), high);
  const min = Math.min(Math.max(filters.min ?? low, low), max - STEP);
  const width = (high - low) / BARS;
  const bars = Array<number>(BARS).fill(0);
  for (const s of matching(stays, filters, "price")) bars[Math.min(BARS - 1, Math.floor((s.price - low) / width))]!++;
  const tallest = Math.max(...bars, 1);
  const part = (n: number) => (n - low) / (high - low);

  return (
    <fieldset className="f-group">
      <legend>Price a night, before fees</legend>
      <div className="f-price" style={{ "--from": part(min), "--to": part(max) } as CSSProperties}>
        <div className="f-bars" aria-hidden="true">
          {bars.map((n, i) => <i key={i} className={low + (i + 1) * width > min && low + i * width < max ? "in" : undefined} style={{ height: n ? `${15 + (n / tallest) * 85}%` : "4%" }} />)}
        </div>
        <div className="f-line" />
        <input type="range" aria-label="Lowest price a night" aria-valuetext={rupees(min)} min={low} max={high} step={STEP} value={min}
          style={{ zIndex: part(min) > .5 ? 2 : 1 }}
          onChange={(e) => { const n = Math.min(Number(e.target.value), max - STEP); change({ min: n <= low ? null : n }); }} />
        <input type="range" aria-label="Highest price a night" aria-valuetext={rupees(max)} min={low} max={high} step={STEP} value={max}
          style={{ zIndex: 1 }}
          onChange={(e) => { const n = Math.max(Number(e.target.value), min + STEP); change({ max: n >= high ? null : n }); }} />
      </div>
      <p className="f-range"><span>{rupees(min)}</span><span>{rupees(max)}</span></p>
    </fieldset>
  );
}
