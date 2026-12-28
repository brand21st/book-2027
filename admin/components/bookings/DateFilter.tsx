"use client";
import { Input } from "@/components/ui/input";
import { dateReady } from "@/lib/calendar";
import { useQueryField } from "@/lib/use-query";

const look = "h-11 w-full min-w-0 rounded-full px-3 text-sm sm:h-9 sm:w-auto";

// Emptying a date removes it from the filter.
const ready = (text: string) => dateReady(text, true);

/** Keeps bookings with at least one night between two dates. */
export default function DateFilter({ from, to }: { from: string; to: string }) {
  const first = useQueryField("from", from, ready);
  const last = useQueryField("to", to, ready);
  return (
    <fieldset className="grid w-full grid-cols-2 gap-3 text-sm sm:flex sm:w-auto sm:items-center text-muted-foreground" aria-busy={first.busy || last.busy}>
      <legend className="sr-only">Nights stayed</legend>
      <label className="grid min-w-0 gap-1 sm:flex sm:items-center sm:gap-2">Staying from<Input type="date" value={first.text} max={last.text || undefined} className={look} onChange={(e) => first.change(e.target.value)} /></label>
      <label className="grid min-w-0 gap-1 sm:flex sm:items-center sm:gap-2">to<Input type="date" value={last.text} min={first.text || undefined} className={look} onChange={(e) => last.change(e.target.value)} /></label>
    </fieldset>
  );
}
