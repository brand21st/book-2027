import { BedDouble, DoorOpen, Percent, Star, type LucideIcon } from "lucide-react";
import type { DashboardStats } from "../../../api/src/types.ts";
import { Card } from "@/components/ui/card";
import { longMonth, plural } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function StatCards({ stats, today, hasRooms, className }: { stats: DashboardStats; today: string; hasRooms: boolean; className?: string }) {
  const cards: [LucideIcon, string | number, string, string][] = [
    [DoorOpen, stats.arriving, "Arriving today", `${stats.leaving} leaving`],
    [BedDouble, stats.staying, "Guests staying", "tonight"],
    [Percent, `${stats.monthPercent}%`, hasRooms ? "Room nights booked" : "Nights booked", `in ${longMonth(today.slice(0, 7)).split(" ")[0]}`],
    [Star, stats.rating?.toFixed(1) ?? "New", "Guest rating", plural(stats.reviews, "review")],
  ];
  return (
    <dl className={cn("grid grid-cols-2 gap-4", className)}>
      {cards.map(([Icon, value, label, note], i) => (
        <Card key={label} className="flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-none ring-0">
          <span className={cn("grid size-8 place-items-center rounded-full", i === 1 ? "bg-primary text-primary-foreground" : "bg-muted")}><Icon className="size-4" aria-hidden="true" /></span>
          <div className="flex flex-col-reverse">
            <dt className="text-sm text-muted-foreground">{label}<span className="block text-xs">{note}</span></dt>
            <dd className="font-heading text-2xl">{value}</dd>
          </div>
        </Card>
      ))}
    </dl>
  );
}
