import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { Day } from "../../../api/src/types.ts";
import BookingPanel from "@/components/bookings/BookingPanel";
import DayLists from "@/components/calendar/DayLists";
import Desk, { NewEntry } from "@/components/calendar/Desk";
import GoToDate from "@/components/calendar/GoToDate";
import HomePicker from "@/components/calendar/HomePicker";
import MonthGrid from "@/components/calendar/MonthGrid";
import Timeline from "@/components/calendar/Timeline";
import Views from "@/components/calendar/Views";
import FilterTabs from "@/components/FilterTabs";
import Problem from "@/components/Problem";
import { getBooking, getCalendar, getDay, getEntry } from "@/lib/api";
import { dateOf, indiaTime, periodOf, periodTitle, viewOf } from "@/lib/calendar";
import { landNames } from "@/lib/format";
import { address, one, type PageQuery } from "@/lib/query";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Calendar" };

/** One home's part of a day. */
function only(day: Day, home: string): Day {
  if (!home) return day;
  const here = <T extends { slug: string }>(list: T[]) => list.filter((x) => x.slug === home);
  return { ...day, arriving: here(day.arriving), leaving: here(day.leaving), staying: here(day.staying), blocked: here(day.blocked), held: here(day.held), holdsEnding: here(day.holdsEnding), freeHomes: here(day.freeHomes), freeRooms: here(day.freeRooms) };
}

export default async function CalendarPage({ searchParams }: { searchParams: PageQuery }) {
  const params = await searchParams;
  const today = indiaTime(new Date()).slice(0, 10);
  const view = viewOf(one(params.view));
  const home = one(params.home).slice(0, 80);
  const land = !home && Object.hasOwn(landNames, one(params.land)) ? one(params.land) : "";
  const asked = dateOf(one(params.from));
  const date = asked || today;
  const query = { view: view === "week" ? "" : view, from: asked, land, home };
  const { from, days } = periodOf(view, date);
  const booking = one(params.booking);
  const entryRef = booking ? "" : one(params.entry);

  const [all, shown, detail, entry] = await Promise.all([
    getCalendar({ days: "1" }), // Every home, for the pickers.
    view === "day" ? getDay({ date, land }) : getCalendar({ from, days: String(days), land, home }),
    booking ? getBooking(booking) : null,
    entryRef ? getEntry(entryRef) : null,
  ]);
  if (entry?.ok && entry.data.kind === "guest") redirect(address("/calendar", { ...query, booking: entryRef }));
  const homes = all.ok ? all.data.stays.map(({ slug, name, place, rooms }) => ({ slug, name, place, rooms })) : [];

  return (
    <Desk homes={homes} today={today} entry={entry} entryRef={entryRef}>
      <header className="mb-3 flex flex-wrap items-center gap-2">
        <h1 className="mr-auto py-1 font-heading text-3xl">Calendar<span className="ml-3 text-lg text-muted-foreground max-sm:ml-0 max-sm:block">{periodTitle(view, from)}</span></h1>
        <Views view={view} date={date} query={query} />
        <GoToDate from={date} />
        {homes.length > 0 && <div className="max-sm:order-1"><NewEntry slug={home} date={from > today ? from : today} /></div>}
        <span className="basis-full max-sm:hidden" />
        <HomePicker homes={homes} home={home} />
        <div className={cn("max-w-full min-w-0 max-sm:order-2", home && "max-sm:hidden")}><FilterTabs label="Landscape" tabs={[["", "All"], ...Object.entries(landNames)].map(([value, label]) => ({ label: label!, here: land === value && !(home && !value), href: address("/calendar", { ...query, land: value, home: "" }) }))} /></div>
      </header>
      {!shown.ok ? <Problem message={shown.error} retry="/calendar" />
        : "date" in shown.data ? <DayLists day={only(shown.data, home)} query={query} />
        : shown.data.stays.length === 0 ? <p className="rounded-2xl border py-20 text-center text-sm text-muted-foreground">No homes to show here yet.</p>
        : view === "month" && home ? <MonthGrid key={home} calendar={shown.data} query={query} />
        : <Timeline key={`${home} ${land}`} calendar={shown.data} query={query} />}
      <BookingPanel reference={booking} detail={detail} />
    </Desk>
  );
}
