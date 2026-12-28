"use client";

import { useState } from "react";
import type { DateRange } from "../../api/src/types.ts";
import { addDays, monthTitle, shortDate } from "@/lib/format";
import Icon from "./Icon";

interface Props { today: string; booked: DateRange[]; checkIn: string; checkOut: string; onChange: (checkIn: string, checkOut: string) => void; months?: 1 | 2; maxNights?: number }

const MONTHS_AHEAD = 12;
const monthAt = (today: string, offset: number) => {
  const d = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + offset);
  return d.toISOString().slice(0, 10);
};

export default function Calendar({ today, booked, checkIn, checkOut, onChange, months = 1, maxNights = 30 }: Props) {
  const startAt = checkIn ? (Number(checkIn.slice(0, 4)) - Number(today.slice(0, 4))) * 12 + Number(checkIn.slice(5, 7)) - Number(today.slice(5, 7)) : 0;
  const [offset, setOffset] = useState(Math.min(Math.max(startAt, 0), MONTHS_AHEAD));

  const nightFree = (d: string) => d >= today && !booked.some((b) => b.checkIn <= d && d < b.checkOut);
  const choosingEnd = !!checkIn && !checkOut;
  // You can leave on a morning when someone else arrives, so check-out only needs the nights before it.
  const canEnd = (d: string) => choosingEnd && d > checkIn && d <= addDays(checkIn, maxNights) && !booked.some((b) => b.checkIn < d && b.checkOut > checkIn);

  const pick = (d: string) => (canEnd(d) ? onChange(checkIn, d) : onChange(d, ""));

  const month = (at: number) => {
    const first = monthAt(today, at);
    const count = Math.round((Date.parse(monthAt(today, at + 1)) - Date.parse(first)) / 86_400_000);
    const lead = (new Date(first).getUTCDay() + 6) % 7;
    return (
      <div key={first} className="cal-month">
        <strong aria-live="polite">{monthTitle(first)}</strong>
        <div className="cal-grid">
          {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => <span key={d} aria-hidden="true">{d}</span>)}
          {Array.from({ length: count }, (_, i) => {
            const d = addDays(first, i);
            const free = nightFree(d);
            const edge = d === checkIn || d === checkOut;
            const inside = !!checkOut && d > checkIn && d < checkOut;
            return (
              <button key={d} type="button" style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
                className={edge ? "edge" : inside ? "inside" : !free && d >= today ? "taken" : undefined}
                disabled={!free && !canEnd(d)} aria-pressed={edge || inside}
                aria-label={`${shortDate(d)}${d === checkIn ? ", check-in" : d === checkOut ? ", check-out" : !free ? ", not available" : ""}`}
                onClick={() => pick(d)}>{i + 1}</button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="calendar">
      <button type="button" className="cal-move" aria-label="Previous month" disabled={offset === 0} onClick={() => setOffset(offset - 1)}><Icon name="left" size={16} /></button>
      <button type="button" className="cal-move next" aria-label="Next month" disabled={offset === MONTHS_AHEAD} onClick={() => setOffset(offset + 1)}><Icon name="right" size={16} /></button>
      <div className="cal-months" data-months={months}>{Array.from({ length: months }, (_, i) => month(offset + i))}</div>
      <p className="quiet">{!checkIn ? "Choose your first night." : choosingEnd ? "Now choose the day you leave." : `${shortDate(checkIn)} to ${shortDate(checkOut)}`}</p>
    </div>
  );
}
