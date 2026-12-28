import type { MonthValue } from "../../../api/src/types.ts";
import Panel from "@/components/dashboard/Panel";
import { longMonth, plural, rupees, scaleTop, shortMonth, shortRupees } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Each column's full height is its amount. Tall ones carry their month and amount inside, short ones above. */
export default function MonthlyValue({ months, current, className }: { months: MonthValue[]; current: string; className?: string }) {
  const top = scaleTop(Math.max(...months.map((m) => m.value)));
  return (
    <Panel title="Booking value" note="By the month guests arrive. No payments are taken yet." className={className}
      aside={<p className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className="size-3 rounded bg-(--ahead) ring-1 ring-border" />Booked so far</p>}>
      <div className="grid grid-cols-[auto_1fr] gap-2 sm:gap-4">
        <div className="flex h-52 flex-col justify-between text-xs text-muted-foreground tabular-nums" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((n) => <span key={n} className="leading-none">{shortRupees((top / 4) * n)}</span>)}
        </div>
        <ul className="grid h-52 grid-cols-7 gap-1.5 py-1.5 sm:gap-3">
          {months.map(({ month, value, bookings }, i) => {
            const share = value / top;
            const inside = share > 0.42;
            const now = month === current;
            const fill = now ? "bg-(--coast)" : month > current ? "bg-(--ahead)" : "bg-(--column)";
            const label = (
              <span className="block text-center">
                <span className={cn("inline-block rounded-full px-2 text-[0.6875rem] leading-5 font-medium", now && "bg-primary text-primary-foreground")}>{shortMonth(month)}</span>
              </span>
            );
            const amount = <span className={cn("block py-1 text-center text-[0.625rem] whitespace-nowrap tabular-nums sm:text-xs", now ? "font-bold" : "text-muted-foreground")}><span className="sm:hidden">{shortRupees(value, 1)}</span><span className="hidden sm:inline">{rupees(value)}</span></span>;
            return (
              <li key={month} className="group relative flex min-w-0 flex-col justify-end" aria-label={`${longMonth(month)}: ${rupees(value)}, ${plural(bookings, "booking")}`}>
                <span className="pointer-events-none absolute inset-x-0 -top-1 z-10 mx-auto w-max rounded-md bg-foreground px-2 py-1 text-xs text-background opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true">{plural(bookings, "booking")}</span>
                {!inside && <div aria-hidden="true">{label}{amount}</div>}
                <div className="rise flex flex-col" style={{ height: `${share * 100}%`, "--i": i } as React.CSSProperties} aria-hidden="true">
                  {inside && <><div className={cn("shrink-0 rounded-xl pt-0.5 pb-1", now ? "bg-(--coast)/45" : fill)}>{label}</div>{amount}</>}
                  <div className={cn("min-h-0 flex-1 rounded-xl transition-[filter] group-hover:brightness-95", fill, now && "hatched")} />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </Panel>
  );
}
