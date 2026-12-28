import Link from "next/link";
import type { AdminGuest } from "../../../api/src/types.ts";
import Panel from "@/components/dashboard/Panel";
import Tier from "@/components/guests/Tier";
import { plural, rupees } from "@/lib/format";

/** Bars compare each guest with the first. */
export default function TopGuests({ guests, hrefFor }: { guests: AdminGuest[]; hrefFor: (key: string) => string }) {
  if (!guests.length) return null;
  const most = guests[0]!.value;
  return (
    <Panel title="Top guests" note="By what their bookings add up to. No payments are taken yet.">
      <ol className="grid gap-1">
        {guests.map((g, i) => (
          <li key={g.key}>
            <Link href={hrefFor(g.key)} scroll={false} prefetch={false} className="grid grid-cols-[1.25rem_1fr_auto] items-center gap-x-3 gap-y-1.5 rounded-xl p-2 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring md:grid-cols-[1.25rem_15rem_1fr_auto]">
              <span className="text-center font-heading text-lg text-muted-foreground">{i + 1}</span>
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><span className="truncate font-medium">{g.name}</span><Tier tier={g.tier} /></span>
              <span className="h-5 overflow-hidden rounded-md bg-muted max-md:order-last max-md:col-span-2 max-md:col-start-2 max-md:h-2.5" aria-hidden="true"><span className="widen hatched block h-full rounded-md bg-(--coast)" style={{ width: `${(g.value / most) * 100}%` }} /></span>
              <span className="text-right text-sm font-medium tabular-nums md:w-28">{rupees(g.value)}<span className="block text-xs font-normal text-muted-foreground">{plural(g.stays + g.coming, "booking")}</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
