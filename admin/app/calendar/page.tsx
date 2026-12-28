import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import BookingPanel from "@/components/bookings/BookingPanel";
import GoToDate from "@/components/calendar/GoToDate";
import Timeline, { Key } from "@/components/calendar/Timeline";
import FilterTabs from "@/components/FilterTabs";
import Problem from "@/components/Problem";
import { Button } from "@/components/ui/button";
import { getBooking, getCalendar } from "@/lib/api";
import { addDays, landNames } from "@/lib/format";
import { address, isoDate, one, type PageQuery } from "@/lib/query";

export const metadata: Metadata = { title: "Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: PageQuery }) {
  const params = await searchParams;
  const land = Object.hasOwn(landNames, one(params.land)) ? one(params.land) : "";
  const query = { from: isoDate(one(params.from)), land };
  const reference = one(params.booking);
  const [calendar, detail] = await Promise.all([getCalendar(query), reference ? getBooking(reference) : null]);
  const move = (days: number) => address("/calendar", { ...query, from: calendar.ok ? addDays(calendar.data.from, days) : "" });
  const arrow = "size-11 rounded-full sm:size-9";

  return (
    <>
      <header className="flex flex-wrap items-center gap-2 pb-3">
        <h1 className="mr-auto py-1 font-heading text-3xl">Calendar</h1>
        {calendar.ok && (
          <nav aria-label="Dates" className="flex items-center gap-2">
            <Button asChild variant="outline" size="icon" className={arrow}><Link href={move(-14)} scroll={false} prefetch={false} aria-label="Two weeks earlier"><ChevronLeft aria-hidden="true" /></Link></Button>
            <Button asChild variant="outline" className="h-11 rounded-full px-4 sm:h-9"><Link href={address("/calendar", { land })} scroll={false} prefetch={false}>Today</Link></Button>
            <Button asChild variant="outline" size="icon" className={arrow}><Link href={move(14)} scroll={false} prefetch={false} aria-label="Two weeks later"><ChevronRight aria-hidden="true" /></Link></Button>
          </nav>
        )}
        <GoToDate from={query.from || (calendar.ok ? calendar.data.from : "")} />
      </header>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <FilterTabs label="Landscape" tabs={[["", "All"], ...Object.entries(landNames)].map(([value, label]) => ({ label: label!, here: land === value, href: address("/calendar", { ...query, land: value }) }))} />
        <Key />
      </div>
      {!calendar.ok ? <Problem message={calendar.error} retry="/calendar" />
        : calendar.data.stays.length === 0 ? <p className="rounded-2xl border py-20 text-center text-sm text-muted-foreground">No homes to show here yet.</p>
        : <Timeline calendar={calendar.data} hrefFor={(booking) => address("/calendar", { ...query, booking })} />}
      <BookingPanel reference={reference} detail={detail} />
    </>
  );
}
