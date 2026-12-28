"use client";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import type { Calendar, CalendarEntry, CalendarStay, DateRange, Room } from "../../../api/src/types.ts";
import { useDesk } from "@/components/calendar/Desk";
import Guide from "@/components/calendar/Guide";
import { about, LOOKS } from "@/components/calendar/looks";
import { laneKey, usePicking, type Row } from "@/components/calendar/use-picking";
import { endText, entryTitle, isFree, lanes, opensWith } from "@/lib/calendar";
import { addDays, dates, daysBetween, dayName, isWeekendNight, plural, shortMonth, shortName, weekday } from "@/lib/format";
import { address, type Query } from "@/lib/query";
import { cn } from "@/lib/utils";

/** From the middle of the arrival day to the middle of the leaving day, so one guest's end meets the next one's start. */
function placeOf({ checkIn, checkOut }: DateRange, from: string, days: number) {
  const arrive = daysBetween(from, checkIn) + 0.5;
  const leave = daysBetween(from, checkOut) + 0.5;
  const start = Math.max(0, arrive);
  const end = Math.min(days, leave);
  return {
    length: end - start,
    style: { left: `calc(${(start / days) * 100}% + 1px)`, width: `calc(${((end - start) / days) * 100}% - 2px)` },
    round: cn(arrive >= 0 && "rounded-l-lg", leave <= days && "rounded-r-lg"),
  };
}

function Bar({ entry: e, from, days, href, slim }: { entry: CalendarEntry; from: string; days: number; href: string; slim: boolean }) {
  const { length, style, round } = placeOf(e, from, days);
  const title = e.kind === "block" ? entryTitle(e) : shortName(entryTitle(e));
  return (
    <li>
      <Link href={href} scroll={false} prefetch={false} draggable={false} data-booking={e.reference} title={about(e)} aria-label={about(e)} style={style}
        className={cn("absolute inset-y-1.5 z-1 flex overflow-hidden px-2", slim ? "items-center gap-1.5" : "flex-col justify-center", "text-xs leading-tight font-semibold outline-none transition-[filter] hover:brightness-95 focus-visible:z-2 focus-visible:ring-2 focus-visible:ring-foreground dark:hover:brightness-110", round, LOOKS[e.state].look)}>
        {length > 0.6 && <span className="truncate">{title}</span>}
        {length > 0.6 && days <= 7 && e.until && <span className="truncate font-normal">Until {endText(e.until)}</span>}
      </Link>
    </li>
  );
}

interface LaneProps { stay: CalendarStay; room: Room | null; entries: CalendarEntry[]; nights: string[]; today: string; activeNight: string | null; pickedIn: string; pickedOut: string; query: Query }
const Lane = memo(function Lane({ stay, room, entries, nights, today, activeNight, pickedIn, pickedOut, query }: LaneProps) {
  const days = nights.length;
  const key = laneKey(stay.slug, room);
  const sold = stay.rooms.length;
  // At a home with rooms, its own row shows who has all of it. The rest is counted.
  const bars = room || !sold ? entries : entries.filter((e) => !e.rooms);
  const name = room ? `${stay.name}, ${room.name}` : stay.name;
  const picked = pickedIn && placeOf({ checkIn: pickedIn, checkOut: pickedOut }, nights[0]!, days);
  return (
    <div className="relative flex-1">
      <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }}>
        {nights.map((night, i) => {
          const free = isFree(entries, night, today);
          const left = !room && sold > 0 && bars.every((e) => night < e.checkIn || night >= e.checkOut) ? stay.roomsFree[i]! : null;
          const leaving = bars.some((e) => e.checkOut === night); // Half this day is under their bar.
          const focus = night === activeNight && { tabIndex: 0, role: "button", "aria-label": `${name}, ${weekday(night)}, ${free ? "free" : night < today ? "past" : "taken"}${left === null ? "" : `, ${left} of ${plural(sold, "room")} free`}` };
          return (
            <span key={night} title={left === null ? undefined : `${left} of ${plural(sold, "room")} free`} data-lane={key} data-night={night} {...focus}
              className={cn("grid place-items-center text-xs tabular-nums outline-none select-none focus-visible:z-2 focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset", leaving && "pl-[50%]", free ? "cursor-pointer hover:bg-primary/10" : "cursor-default text-muted-foreground")}>
              {left !== null && (days <= 7 ? `${left} of ${sold}` : left)}
            </span>
          );
        })}
      </div>
      {picked && <span aria-hidden="true" style={picked.style} className="pointer-events-none absolute inset-y-1 z-1 rounded-lg border-2 border-primary bg-primary/20 dark:border-ring" />}
      <ul aria-label={`Taken at ${name}`}>
        {bars.map((e) => <Bar key={e.reference} entry={e} from={nights[0]!} days={days} href={address("/calendar", { ...query, ...opensWith(e) })} slim={!!room} />)}
      </ul>
    </div>
  );
});

const side = "sticky left-0 z-10 flex w-(--name) shrink-0 border-r bg-card";

export default function Timeline({ calendar: c, query }: { calendar: Calendar; query: Query }) {
  const { openRooms } = useDesk();
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(c.stays.length === 1 ? [c.stays[0]!.slug] : []));
  const scroller = useRef<HTMLDivElement>(null);
  const nights = useMemo(() => Array.from({ length: c.days }, (_, i) => addDays(c.from, i)), [c.from, c.days]);
  const rows = useMemo(() => c.stays.flatMap((stay) => lanes(stay).slice(0, opened.has(stay.slug) ? undefined : 1).map((l): Row & { entries: CalendarEntry[] } => ({ ...l, stay, key: laneKey(stay.slug, l.room) }))), [c.stays, opened]);
  const { handlers, active, pickedDates, hint } = usePicking(rows, nights, c.today, (key, { row, night }) =>
    key === "ArrowRight" ? { row, night: night + 1 } : key === "ArrowLeft" ? { row, night: night - 1 } : key === "ArrowDown" ? { row: row + 1, night } : key === "ArrowUp" ? { row: row - 1, night } : null);
  const columns = { gridTemplateColumns: `repeat(${c.days}, minmax(0, 1fr))` };
  const toggle = (slug: string) => setOpened((now) => { const next = new Set(now); if (!next.delete(slug)) next.add(slug); return next; });

  // A month opens at today, with a day before it for context.
  useEffect(() => {
    const el = scroller.current;
    const at = nights.indexOf(c.today);
    if (el && at > 1) el.scrollLeft = (el.scrollWidth - el.clientWidth) * Math.min(1, (at - 1) / Math.max(1, nights.length - 7));
  }, [nights, c.today]);

  return (
    <>
      <Guide hint={hint} />
      <div ref={scroller} className="max-h-[max(24rem,calc(100dvh-15rem))] overflow-auto overscroll-x-contain rounded-2xl border bg-card [--name:7.5rem] sm:[--name:12rem] lg:max-h-[max(24rem,calc(100dvh-11.5rem))]">
        <div className={c.days > 7 ? "min-w-[calc(var(--name)+64rem)]" : "min-w-[calc(var(--name)+30rem)]"}>
          <div className="sticky top-0 z-20 flex border-b bg-card">
            <p className={cn(side, "flex-col justify-end px-3 pb-1.5 text-xs text-muted-foreground")}>Homes free</p>
            <ol className="grid flex-1 text-center" style={columns}>
              {nights.map((day, i) => (
                <li key={day} className={cn("pt-2 pb-1.5", isWeekendNight(day) && "bg-muted")} aria-label={`${dates({ checkIn: day, checkOut: addDays(day, 1) })}: ${plural(c.freeByNight[i]!, "home")} free`}>
                  <span className="block h-4 text-[0.6875rem] font-semibold whitespace-nowrap">{(i === 0 || day.endsWith("-01")) && shortMonth(day.slice(0, 7))}</span>
                  <span className="block text-[0.6875rem] text-muted-foreground">{dayName(day)}</span>
                  <span className={cn("mx-auto grid size-6 place-items-center rounded-full text-sm font-semibold tabular-nums", day === c.today && "bg-primary text-primary-foreground")}>{Number(day.slice(8))}</span>
                  <span className={cn("mt-1 block text-xs tabular-nums", c.freeByNight[i] === 0 ? "font-bold" : "text-muted-foreground")}>{c.freeByNight[i]}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative" {...handlers}>
            <div className="absolute inset-y-0 right-0 left-(--name) grid" style={columns} aria-hidden="true">
              {nights.map((day) => <div key={day} className={cn("border-r border-border/70 last:border-0", isWeekendNight(day) && "bg-muted", day === c.today && "bg-primary/10 dark:bg-primary/30")} />)}
            </div>
            {rows.map((row) => {
              const { stay, room, key } = row;
              const picked = pickedDates(row, (iso) => addDays(iso, 1));
              const open = opened.has(stay.slug);
              return (
                <div key={key} className={cn("flex border-b last:border-0", room ? "h-10" : "h-12")}>
                  {room ? <div className={cn(side, "items-center pr-2 pl-9 sm:pl-10")}><p className="truncate text-xs text-muted-foreground" title={`${room.name}, sleeps ${room.sleeps}`}>{room.name}</p></div> : (
                    <div className={cn(side, "items-center gap-0.5 pr-1 pl-1")}>
                      {stay.rooms.length ? (
                        <button type="button" aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} the rooms at ${stay.name}`} onClick={() => toggle(stay.slug)} className="grid h-11 w-7 shrink-0 place-items-center rounded-md outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                          <ChevronRight className={cn("size-4 transition-transform", open && "rotate-90")} aria-hidden="true" />
                        </button>
                      ) : <span className="w-2 shrink-0" />}
                      <button type="button" data-home={stay.slug} onClick={() => openRooms(stay.slug)} title={`${stay.name}, ${stay.place}. Open its rooms`} className="min-w-0 flex-1 rounded-md px-1 py-1 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                        <span className="block truncate text-sm font-medium">{stay.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">{stay.hidden && "Hidden · "}{stay.rooms.length > 0 && <span className="max-sm:hidden">{stay.rooms.length} rooms · </span>}{plural(stay.free, "night")} free</span>
                      </button>
                    </div>
                  )}
                  <Lane stay={stay} room={room} entries={row.entries} nights={nights} today={c.today} query={query} activeNight={active.lane === key ? active.night : null} pickedIn={picked?.checkIn ?? ""} pickedOut={picked?.checkOut ?? ""} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
