import Link from "next/link";
import type { Calendar, CalendarEntry } from "../../../api/src/types.ts";
import { addDays, dates, daysBetween, dayName, isWeekendNight, plural, shortMonth, shortName } from "@/lib/format";
import { cn } from "@/lib/utils";

const LOOKS: Record<CalendarEntry["state"], { label: string; look: string }> = {
  upcoming: { label: "Upcoming", look: "bg-(--coast) text-[#0d3543]" },
  staying: { label: "Staying now", look: "bg-(--hills) text-[#10401c]" },
  past: { label: "Past", look: "bg-(--gone) text-foreground" },
  held: { label: "Held", look: "bg-(--desert) text-[#4a3200]" },
  cancelled: { label: "Cancelled", look: "" },
  blocked: { label: "Blocked", look: "hatched bg-[#5f6968] text-white [--hatch:#ffffff26]" },
};
const KEY: CalendarEntry["state"][] = ["past", "staying", "upcoming", "held", "blocked"];

export function Key() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Colours">
      {KEY.map((state) => <li key={state} className="flex items-center gap-1.5"><span className={cn("h-3 w-5 rounded", LOOKS[state].look)} />{LOOKS[state].label}</li>)}
    </ul>
  );
}

/** Runs from the middle of the arrival day to the middle of the leaving day, so one guest's end meets the next one's start. */
function Bar({ entry: e, from, days, href }: { entry: CalendarEntry; from: string; days: number; href: string }) {
  const arrive = daysBetween(from, e.checkIn) + 0.5;
  const leave = daysBetween(from, e.checkOut) + 0.5;
  const start = Math.max(0, arrive);
  const end = Math.min(days, leave);
  const place = { left: `calc(${(start / days) * 100}% + 1px)`, width: `calc(${((end - start) / days) * 100}% - 2px)` };
  const { label, look } = LOOKS[e.state];
  const who = e.state === "blocked" ? "Blocked" : e.guest ? shortName(e.guest) : "No guest";
  const about = `${e.state === "blocked" ? "Blocked" : `${e.guest ?? "No guest"}, ${label.toLowerCase()}`}, ${dates(e)}, ${plural(daysBetween(e.checkIn, e.checkOut), "night")}`;
  const box = cn("absolute inset-y-1.5 flex items-center overflow-hidden px-2 text-xs font-semibold", arrive >= 0 && "rounded-l-lg", leave <= days && "rounded-r-lg", look);
  if (e.state === "blocked") return <li className={box} style={place} title={about}><span className="truncate">{who}</span></li>;
  return (
    <li>
      <Link href={href} scroll={false} prefetch={false} data-booking={e.reference} title={about} aria-label={about} style={place}
        className={cn(box, "outline-none transition-[filter] hover:brightness-95 focus-visible:z-1 focus-visible:ring-2 focus-visible:ring-foreground dark:hover:brightness-110")}>
        {end - start > 0.6 && <span className="truncate">{who}</span>}
      </Link>
    </li>
  );
}

export default function Timeline({ calendar: c, hrefFor }: { calendar: Calendar; hrefFor: (reference: string) => string }) {
  const nights = Array.from({ length: c.days }, (_, i) => addDays(c.from, i));
  const columns = { gridTemplateColumns: `repeat(${c.days}, minmax(0, 1fr))` };
  return (
    <div className="max-h-[max(24rem,calc(100dvh-13rem))] lg:max-h-[max(24rem,calc(100dvh-9.5rem))] overflow-auto overscroll-x-contain rounded-2xl border bg-card [--name:7.5rem] sm:[--name:12rem]" tabIndex={0} role="region" aria-label="Calendar, scrolls sideways">
      <div className="min-w-[calc(var(--name)+58rem)]">
        <div className="sticky top-0 z-20 flex border-b bg-card">
          <p className="sticky left-0 z-10 flex w-(--name) shrink-0 flex-col justify-end border-r bg-card px-3 pb-1.5 text-xs text-muted-foreground">Homes free</p>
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
        <div className="relative">
          <div className="absolute inset-y-0 right-0 left-(--name) grid" style={columns} aria-hidden="true">
            {nights.map((day) => <div key={day} className={cn("border-r border-border/70 last:border-0", isWeekendNight(day) && "bg-muted", day === c.today && "bg-primary/10 dark:bg-primary/30")} />)}
          </div>
          <ul>
            {c.stays.map((stay) => (
              <li key={stay.slug} className="flex h-12 border-b last:border-0">
                <div className="sticky left-0 z-10 flex w-(--name) shrink-0 flex-col justify-center border-r bg-card px-3">
                  <h3 className="truncate text-sm font-medium" title={`${stay.name}, ${stay.place}`}>{stay.name}</h3>
                  <p className="truncate text-xs text-muted-foreground">{stay.hidden && "Hidden · "}{plural(stay.free, "night")} free</p>
                </div>
                <ul className="relative flex-1" aria-label={`Bookings at ${stay.name}`}>
                  {stay.entries.map((entry) => <Bar key={entry.reference} entry={entry} from={c.from} days={c.days} href={hrefFor(entry.reference)} />)}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
