import { ExternalLink } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { AdminBookingDetail } from "../../../api/src/types.ts";
import State from "@/components/bookings/State";
import { Button } from "@/components/ui/button";
import { SheetTitle } from "@/components/ui/sheet";
import { roomNames } from "@/lib/calendar";
import { address } from "@/lib/query";
import { daysBetween, fullDate, plural, rupees, timestamp } from "@/lib/format";
import { SITE_URL } from "@/lib/sections";

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-t px-5 py-4"><h3 className="mb-2 text-xs font-semibold text-muted-foreground">{title}</h3>{children}</section>
);
const Line = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex justify-between gap-4 py-1"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 text-right font-medium break-words tabular-nums">{children}</dd></div>
);
const link = "underline underline-offset-4 hover:text-primary dark:hover:text-ring";

export default function BookingDetail({ booking: b }: { booking: AdminBookingDetail }) {
  const nights = daysBetween(b.checkIn, b.checkOut);
  const hold = b.kind === "hold";
  return (
    <article>
      {b.cover && <div className="relative h-44"><Image src={b.cover.src} alt={b.cover.alt} fill sizes="450px" className="object-cover" /></div>}
      <div className="px-5 py-4">
        <SheetTitle className="text-2xl font-normal">{b.stay}</SheetTitle>
        <p className="mb-3 text-muted-foreground">{b.place}{b.live && <> · <a className={link} href={`${SITE_URL}/stays/${b.slug}`} target="_blank" rel="noreferrer">See the stay<ExternalLink className="ml-1 inline size-3.5" aria-hidden="true" /></a></>}</p>
        <div className="flex flex-wrap items-center gap-2"><State of={b.state} released={b.released} />{b.isDemo && <span className="text-xs text-muted-foreground">Sample {hold ? "hold" : "booking"}</span>}</div>
        {b.kind === "own" && <p className="mt-2 text-sm">Booked by you, payment handled outside Otla.</p>}
        {b.kind !== "guest" && <Button asChild variant="outline" className="mt-3 h-11 rounded-full px-4 sm:h-9"><Link href={address("/calendar", { home: b.slug, from: b.checkIn, entry: b.reference })} prefetch={false}>{b.state === "cancelled" || b.state === "past" ? "Open on the calendar" : `Change this ${hold ? "hold" : "booking"}`}</Link></Button>}
      </div>
      <Block title="Dates">
        <dl><Line label="Arrives">{fullDate(b.checkIn)}</Line><Line label="Leaves">{fullDate(b.checkOut)}</Line><Line label="Length">{plural(nights, "night")}</Line>{b.rooms && <Line label="Rooms">{roomNames(b.rooms)}</Line>}{!hold && <Line label="Guests">{b.guests}</Line>}{b.until && <Line label={b.state === "held" ? "Held until" : "Was held until"}>{timestamp(b.until)}</Line>}</dl>
      </Block>
      <Block title={hold ? "Held for" : "Guest"}>
        {b.guest ? (
          <dl>
            <Line label="Name">{b.guestKey && !hold ? <Link className={link} href={address("/guests", { guest: b.guestKey })} prefetch={false}>{b.guest}</Link> : b.guest}</Line>
            {b.email && <Line label="Email">{b.isDemo ? b.email : <a className={link} href={`mailto:${b.email}`}>{b.email}</a>}</Line>}
            <Line label="Phone">{b.phone ? <a className={link} href={`tel:${b.phone.replace(/[^+\d]/g, "")}`}>{b.phone}</a> : "Not given"}</Line>
            {b.kind === "guest" && <Line label="Other bookings">{b.otherBookings || "None"}</Line>}
          </dl>
        ) : <p>No guest account is linked to this booking.</p>}
      </Block>
      {b.note && <Block title="Note"><p className="break-words whitespace-pre-wrap">{b.note}</p></Block>}
      {b.kind === "own" && <Block title="Price"><dl><div className="flex items-baseline justify-between text-base font-semibold"><dt>Agreed total</dt><dd className="tabular-nums">{rupees(b.total)}</dd></div></dl></Block>}
      {b.kind === "guest" && <Block title="Price">
        <dl>
          <Line label={`${rupees(b.nightly)} × ${plural(nights, "night")}`}>{rupees(b.subtotal)}</Line>{b.discount > 0 && <Line label={b.discountLabel ?? "Discount"}>−{rupees(b.discount)}</Line>}<Line label="Cleaning">{rupees(b.cleaning)}</Line><Line label="Service fee">{rupees(b.service)}</Line>
          <div className="mt-1.5 flex items-baseline justify-between border-t pt-2.5 text-base font-semibold"><dt>Total</dt><dd className="tabular-nums">{rupees(b.total)}</dd></div>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">Nothing has been charged. Payments aren't switched on yet.</p>
      </Block>}
      <Block title="Record">
        <dl><Line label="Reference"><span className="break-all">{b.reference}</span></Line><Line label={hold ? "Added" : "Booked"}>{timestamp(b.bookedAt)}</Line>{b.cancelledAt && <Line label="Cancelled">{timestamp(b.cancelledAt)}</Line>}</dl>
      </Block>
    </article>
  );
}
