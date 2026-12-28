import type { BookingState } from "../../../api/src/types.ts";
import { Badge } from "@/components/ui/badge";

export const STATES: Record<BookingState, { label: string; look: string }> = {
  upcoming: { label: "Upcoming", look: "bg-[#e2f4f9] text-[#13607a] dark:bg-[#1b3640] dark:text-[#9bd7e8]" },
  staying: { label: "Staying", look: "bg-[#e3f8e6] text-[#17692f] dark:bg-[#1f3a26] dark:text-[#9fe0ab]" },
  past: { label: "Past", look: "bg-muted text-muted-foreground" },
  cancelled: { label: "Cancelled", look: "bg-[#fde8e6] text-[#a12c20] dark:bg-[#43211e] dark:text-[#f3a79e]" },
  held: { label: "Held", look: "bg-[#fdf3d3] text-[#7a5600] dark:bg-[#3d3216] dark:text-[#ecd08a]" },
};

export default function State({ of, released }: { of: BookingState; released?: boolean }) {
  return <Badge className={STATES[of].look}>{released ? "Released" : STATES[of].label}</Badge>;
}
