import type { CalendarEntry } from "../../../api/src/types.ts";
import { LOOKS } from "@/components/calendar/looks";
import { cn } from "@/lib/utils";

const KEY: CalendarEntry["state"][] = ["past", "staying", "upcoming", "held", "blocked"];

/** How to pick nights, or how the pick is going, beside what the colours mean. */
export default function Guide({ hint }: { hint: string }) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
      <p role="status" className={cn("min-h-5 text-sm", hint ? "font-medium" : "text-muted-foreground")}>{hint || <><span className="pointer-coarse:hidden">Drag across free nights, or click the first and the last, to block or hold them.</span><span className="hidden pointer-coarse:inline">Tap the first and last free nights to close them.</span></>}</p>
      <ul className="flex flex-wrap gap-x-2.5 gap-y-1 sm:gap-x-4 text-xs text-muted-foreground" aria-label="Colours">
        {KEY.map((state) => <li key={state} className="flex items-center gap-1.5"><span className={cn("size-3 rounded sm:w-5", LOOKS[state].look)} />{LOOKS[state].label}</li>)}
      </ul>
    </div>
  );
}
