import { BadgePercent, IndianRupee, Repeat, Users, type LucideIcon } from "lucide-react";
import type { GuestSummary } from "../../../api/src/types.ts";
import { Card } from "@/components/ui/card";
import { plural, rupees } from "@/lib/format";

const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

export default function GuestStats({ summary: s }: { summary: GuestSummary }) {
  const cards: [LucideIcon, string | number, string, string][] = [
    [Users, s.booked, "Guests who've booked", "not counting cancelled bookings"],
    [Repeat, s.repeat, "Repeat guests", `${share(s.repeat, s.booked)}% booked more than once`],
    [IndianRupee, `${share(s.repeatValue, s.value)}%`, "Value from repeat guests", `${rupees(s.repeatValue)} of ${rupees(s.value)}`],
    [BadgePercent, rupees(s.saved), "Discounts given", `${plural(s.openDiscounts, "one-off")} not used yet`],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {cards.map(([Icon, value, label, note]) => (
        <Card key={label} className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border p-4 shadow-none ring-0">
          <span className="grid size-8 place-items-center rounded-full bg-muted"><Icon className="size-4" aria-hidden="true" /></span>
          <div className="flex flex-col-reverse">
            <dt className="text-sm text-muted-foreground">{label}<span className="block text-xs tabular-nums">{note}</span></dt>
            <dd className="font-heading text-2xl">{value}</dd>
          </div>
        </Card>
      ))}
    </dl>
  );
}
