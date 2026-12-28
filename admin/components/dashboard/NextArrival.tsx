import { Route } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { AdminBooking } from "../../../api/src/types.ts";
import { daysBetween, plural, weekday } from "@/lib/format";
import { address } from "@/lib/query";
import { cn } from "@/lib/utils";

export default function NextArrival({ booking: b, today, className }: { booking: AdminBooking | null; today: string; className?: string }) {
  if (!b) return <section className={cn("grid min-h-64 place-content-center rounded-2xl border p-4 text-center text-sm text-muted-foreground", className)}>No one is due to arrive.</section>;
  const wait = daysBetween(today, b.checkIn);
  return (
    <section aria-label="Next arrival" className={cn("relative isolate flex min-h-72 flex-col overflow-hidden rounded-2xl bg-[#22302f] p-4 text-white", className)}>
      {b.cover && <Image src={b.cover.src} alt="" fill sizes="(min-width: 1280px) 25vw, 100vw" className="-z-20 object-cover" />}
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-black/65 via-black/30 to-black/75" />
      <h2 className="text-lg leading-tight font-semibold"><Link href={address("/bookings", { booking: b.reference })} prefetch={false} className="outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring focus-visible:after:ring-inset">{b.stay}</Link></h2>
      <p className="text-xs">{b.place} · {weekday(b.checkIn)}</p>
      <p className="mt-auto font-heading text-4xl">{wait === 0 ? "Today" : wait === 1 ? "Tomorrow" : `${wait} days`}</p>
      <p className="mt-1 text-sm">{b.guest ?? "A guest"} arrives</p>
      <p className="text-sm">{plural(b.guests, "guest")} · {plural(daysBetween(b.checkIn, b.checkOut), "night")}</p>
      <p className="mt-3 flex items-center gap-1.5 rounded-lg bg-black/45 px-2.5 py-1.5 text-xs"><Route className="size-3.5 shrink-0" aria-hidden="true" />{b.arrival.time} from {b.arrival.from}</p>
    </section>
  );
}
