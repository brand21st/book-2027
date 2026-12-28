import type { Metadata } from "next";
import Link from "next/link";
import type { GuestGroup, GuestSort } from "../../../api/src/types.ts";
import DetailSheet from "@/components/bookings/DetailSheet";
import Pages from "@/components/bookings/Pages";
import Panel from "@/components/dashboard/Panel";
import FilterTabs from "@/components/FilterTabs";
import GuestDetail from "@/components/guests/GuestDetail";
import GuestRows from "@/components/guests/GuestRows";
import GuestStats from "@/components/guests/GuestStats";
import LoyaltyLevels from "@/components/guests/LoyaltyLevels";
import SortPicker from "@/components/guests/SortPicker";
import TopGuests from "@/components/guests/TopGuests";
import Problem from "@/components/Problem";
import Search from "@/components/Search";
import { Button } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";
import { getGuest, getGuests } from "@/lib/api";
import { plural } from "@/lib/format";
import { address, one, type PageQuery } from "@/lib/query";

export const metadata: Metadata = { title: "Guests" };

const GROUPS: Record<GuestGroup, string> = { all: "All", repeat: "Repeat", coming: "Staying or coming", none: "Not booked" };
const SORTS: GuestSort[] = ["value", "stays", "recent", "name"];

export default async function Guests({ searchParams }: { searchParams: PageQuery }) {
  const params = await searchParams;
  const group = Object.hasOwn(GROUPS, one(params.group)) ? (one(params.group) as GuestGroup) : "all";
  const sort = SORTS.find((s) => s === one(params.sort)) ?? "value";
  const page = /^[1-9]\d{0,4}$/.test(one(params.page)) ? one(params.page) : "";
  // The usual choices stay out of the address.
  const query = { q: one(params.q).trim().slice(0, 80), group: group === "all" ? "" : group, sort: sort === "value" ? "" : sort, page };
  const key = one(params.guest);
  const [list, guest] = await Promise.all([getGuests(query), key ? getGuest(key) : null]);
  const hrefFor = (next: string) => address("/guests", { ...query, guest: next });
  const filtered = query.q || query.group;

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 pb-3">
        <h1 className="mr-auto py-1 font-heading text-3xl">Guests</h1>
        {list.ok && <LoyaltyLevels loyalty={list.data.loyalty} />}
        <Search q={query.q} what="guests" by="name, email or phone" />
      </header>
      {!list.ok ? <Problem message={list.error} retry="/guests" /> : (
        <div className="grid min-w-0 gap-4">
          <GuestStats summary={list.data.summary} />
          {!filtered && !page && <TopGuests guests={list.data.top} hrefFor={hrefFor} />}
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <FilterTabs label="Kind of guest" tabs={Object.entries(GROUPS).map(([g, label]) => ({ label, count: list.data.counts[g as GuestGroup], here: g === group, href: address("/guests", { ...query, group: g === "all" ? "" : g, page: "" }) }))} />
            <SortPicker sort={sort} />
          </div>
          <Panel title={plural(list.data.total, "guest")} aside={filtered && <Button asChild variant="ghost" className="h-11 sm:h-8"><Link href="/guests" prefetch={false}>Clear filters</Link></Button>}>
            {list.data.total === 0
              ? <p className="py-16 text-center text-sm text-muted-foreground">{filtered ? "No guests match these filters." : "No guests yet. They'll appear here as people sign up or book."}</p>
              : <GuestRows guests={list.data.guests} hrefFor={hrefFor} />}
            <Pages page={list.data.page} pages={list.data.pages} query={query} path="/guests" />
          </Panel>
        </div>
      )}
      {guest && (
        <DetailSheet key={key} reference={key} part="guest">
          {guest.ok ? <GuestDetail guest={guest.data} /> : <div className="p-5"><SheetTitle className="mb-2 text-2xl font-normal">Can't show this guest</SheetTitle><p>{guest.error}</p></div>}
        </DetailSheet>
      )}
    </>
  );
}
