import type { Metadata } from "next";
import Link from "next/link";
import BookingPanel from "@/components/bookings/BookingPanel";
import BookingRows from "@/components/bookings/BookingRows";
import DateFilter from "@/components/bookings/DateFilter";
import Pages from "@/components/bookings/Pages";
import type { BookingState } from "../../../api/src/types.ts";
import { STATES } from "@/components/bookings/State";
import Panel from "@/components/dashboard/Panel";
import FilterTabs from "@/components/FilterTabs";
import Problem from "@/components/Problem";
import Search from "@/components/Search";
import { Button } from "@/components/ui/button";
import { getBooking, getBookings } from "@/lib/api";
import { plural } from "@/lib/format";
import { address, isoDate, one, type PageQuery, type Query } from "@/lib/query";

export const metadata: Metadata = { title: "Bookings" };

const ORDER: Record<string, string> = { "": "Newest booking first", upcoming: "Next to arrive first", staying: "First to arrive first", past: "Last to leave first", cancelled: "Newest booking first", held: "Newest booking first" };

function tabs(counts: Record<BookingState, number>, query: Query) {
  const states = Object.entries(STATES).map(([state, { label }]) => ({ state, label, count: counts[state as BookingState] }));
  return [{ state: "", label: "All", count: states.reduce((n, s) => n + s.count, 0) }, ...states]
    .map(({ state, ...tab }) => ({ ...tab, here: (query.state ?? "") === state, href: address("/bookings", { ...query, state, page: "" }) }));
}

export default async function Bookings({ searchParams }: { searchParams: PageQuery }) {
  const params = await searchParams;
  const state = Object.hasOwn(STATES, one(params.state)) ? one(params.state) : "";
  const page = /^[1-9]\d{0,4}$/.test(one(params.page)) ? one(params.page) : "";
  const query = { q: one(params.q).trim().slice(0, 80), state, from: isoDate(one(params.from)), to: isoDate(one(params.to)), page };
  const reference = one(params.booking);
  const [list, detail] = await Promise.all([getBookings(query), reference ? getBooking(reference) : null]);
  const filtered = query.q || state || query.from || query.to;

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 pb-3">
        <h1 className="mr-auto py-1 font-heading text-3xl">Bookings</h1>
        <Search q={query.q} />
      </header>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {list.ok && <FilterTabs label="Booking status" tabs={tabs(list.data.counts, query)} />}
        <DateFilter from={query.from} to={query.to} />
      </div>
      {!list.ok ? <Problem message={list.error} retry="/bookings" /> : (
        <Panel title={plural(list.data.total, "booking")} note={list.data.total > 1 ? ORDER[state] : undefined}
          aside={filtered && <Button asChild variant="ghost" className="h-11 sm:h-8"><Link href="/bookings" prefetch={false}>Clear filters</Link></Button>}>
          {list.data.total === 0
            ? <p className="py-16 text-center text-sm text-muted-foreground">{filtered ? "No bookings match these filters." : "No bookings yet. They'll appear here as guests reserve."}</p>
            : <BookingRows rows={list.data.bookings} hrefFor={(booking) => address("/bookings", { ...query, booking })} />}
          <Pages page={list.data.page} pages={list.data.pages} query={query} />
        </Panel>
      )}
      <BookingPanel reference={reference} detail={detail} />
    </>
  );
}
