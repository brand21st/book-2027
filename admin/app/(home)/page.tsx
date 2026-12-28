import { ExternalLink } from "lucide-react";
import Link from "next/link";
import BookingRows from "@/components/bookings/BookingRows";
import Capacity from "@/components/dashboard/Capacity";
import MonthlyValue from "@/components/dashboard/MonthlyValue";
import NextArrival from "@/components/dashboard/NextArrival";
import Panel from "@/components/dashboard/Panel";
import StatCards from "@/components/dashboard/StatCards";
import Problem from "@/components/Problem";
import Search from "@/components/Search";
import { Button } from "@/components/ui/button";
import { getBookings, getDashboard } from "@/lib/api";
import { plural } from "@/lib/format";
import { address, one, type PageQuery } from "@/lib/query";
import { SITE_URL } from "@/lib/sections";

export default async function Today({ searchParams }: { searchParams: PageQuery }) {
  const params = await searchParams;
  const days = [1, 7, 30].find((n) => String(n) === one(params.days)) ?? 1;
  const q = one(params.q).trim().slice(0, 80);
  const [dashboard, found] = await Promise.all([getDashboard(days), q ? getBookings({ q, size: "6" }) : null]);
  const rows = found?.ok ? found.data.bookings : dashboard.ok ? dashboard.data.latest : [];
  const failed = !dashboard.ok ? dashboard.error : found && !found.ok ? found.error : null;

  return (
    <>
      <header className="flex flex-wrap items-center gap-3 pb-3">
        <h1 className="mr-auto py-1 font-heading text-3xl">Today</h1>
        <Search q={q} />
        <Button asChild className="h-11 rounded-full px-5 sm:h-10"><a href={SITE_URL} target="_blank" rel="noreferrer">Open site<ExternalLink aria-hidden="true" /></a></Button>
      </header>
      {failed || !dashboard.ok ? (
        <Problem message={failed ?? ""} retry="/" />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <Capacity className="xl:col-span-12" {...dashboard.data} />
          <StatCards className="xl:col-span-4" today={dashboard.data.today} stats={dashboard.data.stats} hasRooms={dashboard.data.hasRooms} />
          <MonthlyValue className="xl:col-span-8" months={dashboard.data.months} current={dashboard.data.today.slice(0, 7)} />
          <Panel className="xl:col-span-9" title={q ? `Bookings matching "${q}"` : "Latest bookings"} note={found?.ok && found.data.total > rows.length ? `The newest ${rows.length} of ${plural(found.data.total, "booking")}` : undefined}
            aside={<Button asChild variant="ghost" className="h-11 sm:h-8"><Link href={address("/bookings", { q })}>See all</Link></Button>}>
            {rows.length ? <BookingRows rows={rows} hrefFor={(booking) => address("/bookings", { q, booking })} /> : <p className="py-10 text-center text-sm text-muted-foreground">{q ? "No booking has that guest, stay, town or reference." : "No bookings yet."}</p>}
          </Panel>
          <NextArrival className="xl:col-span-3" today={dashboard.data.today} booking={dashboard.data.next} />
        </div>
      )}
    </>
  );
}
