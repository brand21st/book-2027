import type { Dashboard } from "../../../api/src/types.ts";
import Link from "next/link";
import Panel from "@/components/dashboard/Panel";
import Person from "@/components/dashboard/Person";
import RangePicker from "@/components/dashboard/RangePicker";
import { landNames, plural } from "@/lib/format";

const SHOWN = 4;

export default function Capacity({ lands, staying, stats, days, hasRooms, className }: Pick<Dashboard, "lands" | "staying" | "stats" | "days" | "hasRooms"> & { className?: string }) {
  return (
    <Panel title={hasRooms ? "Room nights booked" : "Nights booked"} className={className} aside={<RangePicker days={days} />}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        {staying.slice(0, SHOWN).map((s) => (
          <span key={s.reference} className="inline-flex items-center gap-2 rounded-full border py-0.5 pr-2.5 pl-1" title={s.stay}>
            <Person name={s.guest} /><span className="font-medium text-[#1c7a3a] dark:text-[#8fd69c]">{plural(s.guests, "guest")}</span>
          </span>
        ))}
        {staying.length > SHOWN && <span className="text-muted-foreground">and {plural(staying.length - SHOWN, "more booking")}</span>}
        <p className="ml-auto font-heading text-lg">{plural(stats.staying, "guest")} staying</p>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 2xl:grid-cols-6">
        {lands.map(({ land, booked, nights }) => (
          <li key={land}>
            <div className="h-7 overflow-hidden rounded-lg bg-muted">
              <div className="widen hatched h-full rounded-lg" style={{ width: `${nights ? (booked / nights) * 100 : 0}%`, backgroundColor: `var(--${land})` }} />
            </div>
            <p className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-medium">
              <Link href={`/calendar?land=${land}`} prefetch={false} className="underline-offset-4 hover:underline">{landNames[land]}</Link><span className="tabular-nums">{booked}<span className="text-xs font-normal text-muted-foreground"> / {plural(nights, "night")}</span></span>
            </p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
