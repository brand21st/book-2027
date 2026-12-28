import type { CalendarEntry } from "../../../api/src/types.ts";
import { endText, entryTitle, roomNames } from "@/lib/calendar";
import { dates, daysBetween, plural } from "@/lib/format";

export const LOOKS: Record<CalendarEntry["state"], { label: string; look: string }> = {
  upcoming: { label: "Upcoming", look: "bg-(--coast) text-[#0d3543]" },
  staying: { label: "Staying", look: "bg-(--hills) text-[#10401c]" },
  past: { label: "Past", look: "bg-(--gone) text-foreground" },
  held: { label: "On hold", look: "bg-(--desert) text-[#4a3200]" },
  cancelled: { label: "Cancelled", look: "" },
  blocked: { label: "Blocked", look: "hatched bg-[#5f6968] text-white [--hatch:#ffffff26]" },
};

/** Everything about an entry in one line, for tooltips and screen readers. */
export const about = (e: CalendarEntry) => [
  entryTitle(e), e.kind === "block" ? "blocked" : LOOKS[e.state].label.toLowerCase(), e.rooms && roomNames(e.rooms), dates(e), plural(daysBetween(e.checkIn, e.checkOut), "night"), e.until && `until ${endText(e.until)}`,
].filter(Boolean).join(", ");
