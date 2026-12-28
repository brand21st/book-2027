"use client";
import Link from "next/link";
import type { Day, DayEntry } from "../../../api/src/types.ts";
import { useDesk } from "@/components/calendar/Desk";
import { about, LOOKS } from "@/components/calendar/looks";
import { Button } from "@/components/ui/button";
import { endText, entryTitle, opensWith, roomNames } from "@/lib/calendar";
import { addDays, dates } from "@/lib/format";
import { address, type Query } from "@/lib/query";
import { cn } from "@/lib/utils";

const card = "rounded-2xl border bg-card p-4";

function List({ title, entries, query }: { title: string; entries: DayEntry[]; query: Query }) {
  if (!entries.length) return null;
  return (
    <section className={card}>
      <h2 className="mb-2 flex items-baseline justify-between font-heading text-lg">{title}<span className="font-sans text-sm text-muted-foreground tabular-nums">{entries.length}</span></h2>
      <ul className="grid gap-1">
        {entries.map((e) => (
          <li key={e.reference}>
            <Link href={address("/calendar", { ...query, ...opensWith(e) })} scroll={false} prefetch={false} data-booking={e.reference} aria-label={`${e.stay}: ${about(e)}`}
              className="flex items-center gap-3 rounded-xl px-2 py-2 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
              <span className={cn("h-9 w-1.5 shrink-0 rounded-full", LOOKS[e.state].look)} />
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{entryTitle(e)}</span><span className="block truncate text-xs text-muted-foreground">{e.stay}{e.rooms && `, ${roomNames(e.rooms)}`}</span></span>
              <span className="shrink-0 text-right text-xs text-muted-foreground">{e.until ? `Until ${endText(e.until)}` : dates(e)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DayLists({ day: d, query }: { day: Day; query: Query }) {
  const { start } = useDesk();
  const past = d.date < d.today;
  const add = (slug: string, room: string | null) => start({ slug, room, checkIn: d.date, checkOut: addDays(d.date, 1) });
  const pill = "h-11 rounded-full px-4 sm:h-8";
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <div className="grid gap-4">
        <List title="Arriving" entries={d.arriving} query={query} />
        <List title="Leaving" entries={d.leaving} query={query} />
        <List title="Staying" entries={d.staying} query={query} />
      </div>
      <div className="grid gap-4">
        <List title="On hold" entries={d.held} query={query} />
        <List title="Holds ending this day" entries={d.holdsEnding} query={query} />
        <List title="Blocked" entries={d.blocked} query={query} />
        {d.freeRooms.length > 0 && (
          <section className={card}>
            <h2 className="mb-2 font-heading text-lg">Rooms free that night</h2>
            <ul className="grid gap-3">
              {d.freeRooms.map((h) => (
                <li key={h.slug}><h3 className="mb-1.5 text-sm font-medium">{h.name}</h3>
                  <div className="flex flex-wrap gap-1.5">{h.rooms.map((r) => past ? <span key={r.id} className="text-sm text-muted-foreground">{r.name}</span>
                    : <Button key={r.id} variant="outline" className={pill} onClick={() => add(h.slug, r.id)} aria-label={`Block or hold ${r.name} at ${h.name}`}>{r.name}</Button>)}</div></li>
              ))}
            </ul>
          </section>
        )}
        <section className={card}>
          <h2 className="mb-2 flex items-baseline justify-between font-heading text-lg">Homes free that night<span className="font-sans text-sm text-muted-foreground tabular-nums">{d.freeHomes.length}</span></h2>
          {d.freeHomes.length ? (
            <ul className="grid gap-1">
              {d.freeHomes.map((h) => (
                <li key={h.slug} className="flex items-center justify-between gap-3 py-1"><span className="min-w-0"><span className="block truncate font-medium">{h.name}</span><span className="block truncate text-xs text-muted-foreground">{h.place}</span></span>
                  {!past && <Button variant="outline" className={pill} onClick={() => add(h.slug, null)} aria-label={`Block or hold ${h.name}`}>Block or hold</Button>}</li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Every home has someone in it, or is closed.</p>}
        </section>
      </div>
    </div>
  );
}
