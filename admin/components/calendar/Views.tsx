import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { step, VIEWS, type View } from "@/lib/calendar";
import { address, type Query } from "@/lib/query";
import { cn } from "@/lib/utils";

const NAMES = { day: "Day", week: "Week", month: "Month" };

/** Which view, and which dates it shows. */
export default function Views({ view, date, query }: { view: View; date: string; query: Query }) {
  const to = (changes: Query) => address("/calendar", { ...query, ...changes });
  const arrow = "size-11 rounded-full sm:size-9";
  return (
    <>
      <nav aria-label="View" className="flex rounded-full bg-muted p-1">
        {VIEWS.map((v) => <Link key={v} href={to({ view: v })} scroll={false} prefetch={false} aria-current={v === view ? "true" : undefined}
          className={cn("grid h-9 place-items-center rounded-full px-3.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-7", v === view && "bg-background shadow-sm dark:bg-accent")}>{NAMES[v]}</Link>)}
      </nav>
      <nav aria-label="Dates" className="flex items-center gap-1.5">
        <Button asChild variant="outline" size="icon" className={arrow}><Link href={to({ from: step(view, date, -1) })} scroll={false} prefetch={false} aria-label={`Previous ${view}`}><ChevronLeft aria-hidden="true" /></Link></Button>
        <Button asChild variant="outline" className="h-11 rounded-full px-4 sm:h-9"><Link href={to({ from: "" })} scroll={false} prefetch={false}>Today</Link></Button>
        <Button asChild variant="outline" size="icon" className={arrow}><Link href={to({ from: step(view, date, 1) })} scroll={false} prefetch={false} aria-label={`Next ${view}`}><ChevronRight aria-hidden="true" /></Link></Button>
      </nav>
    </>
  );
}
