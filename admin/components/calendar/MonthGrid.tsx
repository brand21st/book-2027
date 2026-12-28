"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Calendar } from "../../../api/src/types.ts";
import { useDesk } from "@/components/calendar/Desk";
import Guide from "@/components/calendar/Guide";
import { about, LOOKS } from "@/components/calendar/looks";
import { laneKey, usePicking, type Row } from "@/components/calendar/use-picking";
import { Button } from "@/components/ui/button";
import { entryTitle, isFree, lanes, opensWith, roomNames } from "@/lib/calendar";
import { addDays, shortName, weekday } from "@/lib/format";
import { address, type Query } from "@/lib/query";
import { cn } from "@/lib/utils";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** One home's month, the way a wall calendar shows it. */
export default function MonthGrid({ calendar: c, query }: { calendar: Calendar; query: Query }) {
  const { openRooms } = useDesk();
  const stay = c.stays[0]!;
  const [roomId, setRoomId] = useState("");
  const lane = lanes(stay).find((l) => l.room?.id === roomId) ?? lanes(stay)[0]!;
  const nights = useMemo(() => Array.from({ length: c.days }, (_, i) => addDays(c.from, i)), [c.from, c.days]);
  const row: Row = { key: laneKey(stay.slug, lane.room), stay, room: lane.room };
  const { handlers, active, pickedDates, hint } = usePicking([row], nights, c.today, (key, { row: r, night }) => {
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }[key];
    return by ? { row: r, night: night + by } : null;
  });
  const picked = pickedDates(row, (iso) => addDays(iso, 1));
  const lead = (new Date(c.from).getUTCDay() + 6) % 7;
  return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {stay.rooms.length > 0 && (
          <div role="group" aria-label="Show" className="contents">
            {[{ id: "", name: "Whole home" }, ...stay.rooms].map((r) => (
              <button key={r.id} type="button" aria-pressed={(lane.room?.id ?? "") === r.id} onClick={() => setRoomId(r.id)}
                className={cn("h-11 rounded-full px-4 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9", (lane.room?.id ?? "") === r.id ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-accent")}>{r.name}</button>
            ))}
          </div>
        )}
        <Button variant="outline" className="h-11 rounded-full px-4 sm:h-9" onClick={() => openRooms(stay.slug)}>{stay.rooms.length ? "Edit rooms" : "Add rooms"}</Button>
      </div>
      <Guide hint={hint} />
      <div {...handlers} className="overflow-hidden rounded-2xl border bg-card">
        <div className="grid grid-cols-7 border-b text-center text-xs text-muted-foreground" aria-hidden="true">{DAYS.map((d) => <span key={d} className="py-2">{d}</span>)}</div>
        <div className="grid grid-cols-7 gap-px bg-border">
          {Array.from({ length: lead }, (_, i) => <span key={i} className="bg-muted" />)}
          {nights.map((night) => {
            const here = lane.entries.filter((e) => e.checkIn <= night && night < e.checkOut);
            const free = isFree(lane.entries, night, c.today);
            const chosen = picked && picked.checkIn <= night && night < picked.checkOut;
            const focus = night === active.night && { tabIndex: 0, role: "button", "aria-label": `${stay.name}${lane.room ? `, ${lane.room.name}` : ""}, ${weekday(night)}, ${free ? "free" : here.length ? "taken" : "past"}` };
            return (
              <div key={night} data-lane={row.key} data-night={night}
                className={cn("relative flex min-h-20 flex-col gap-1 bg-card px-0 py-1.5 select-none sm:min-h-24", free ? "cursor-pointer hover:bg-accent" : night < c.today && "bg-muted", chosen && "bg-primary/20 dark:bg-primary/40")}>
                <span {...focus} data-lane={row.key} data-night={night} className={cn("mx-1.5 grid size-6 place-items-center self-start rounded-full text-sm font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-foreground", night === c.today && "bg-primary text-primary-foreground")}>{Number(night.slice(8))}</span>
                {here.map((e) => (
                  <Link key={e.reference} href={address("/calendar", { ...query, ...opensWith(e) })} scroll={false} prefetch={false} draggable={false} data-booking={e.reference} title={about(e)} aria-label={about(e)}
                    className={cn("block truncate px-1.5 py-1 text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-foreground", e.checkIn === night && "ml-1 rounded-l-md", addDays(night, 1) === e.checkOut && "mr-1 rounded-r-md", LOOKS[e.state].look)}>
                    {e.kind === "block" ? entryTitle(e) : shortName(entryTitle(e))}{!lane.room && e.rooms && <span className="font-normal"> · {roomNames(e.rooms)}</span>}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
