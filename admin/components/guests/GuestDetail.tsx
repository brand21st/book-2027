import Link from "next/link";
import type { AdminGuestDetail } from "../../../api/src/types.ts";
import State from "@/components/bookings/State";
import { Initials } from "@/components/dashboard/Person";
import Discounts from "@/components/guests/Discounts";
import Tier from "@/components/guests/Tier";
import { SheetTitle } from "@/components/ui/sheet";
import { dates, fullDate, plural, rupees } from "@/lib/format";
import { address } from "@/lib/query";

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-t px-5 py-4"><h3 className="mb-2 text-xs font-semibold text-muted-foreground">{title}</h3>{children}</section>
);
const Line = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex justify-between gap-4 py-1"><dt className="text-muted-foreground">{label}</dt><dd className="min-w-0 text-right font-medium break-words tabular-nums">{children}</dd></div>
);
const link = "underline underline-offset-4 hover:text-primary dark:hover:text-ring";

function Loyalty({ guest: g }: { guest: AdminGuestDetail }) {
  if (!g.loyaltyOn) return <p className="text-muted-foreground">Loyalty is switched off.</p>;
  const left = g.next ? g.next.stays - g.stays : 0;
  return (
    <div className="grid gap-2">
      <p>{g.tier ? `${g.tier.percent}% off the nights of every booking, as a ${g.tier.name} guest.` : "No level yet."}</p>
      {g.next && (
        <>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true"><div className="h-full rounded-full bg-(--backwater)" style={{ width: `${(g.stays / g.next.stays) * 100}%` }} /></div>
          <p className="text-muted-foreground">{plural(left, "more completed stay")} to {g.next.name}, {g.next.percent}% off.</p>
        </>
      )}
      {!g.account && <p className="text-muted-foreground">They don't have an Otla account, so nothing comes off by itself. Use this as a guide when you agree a price.</p>}
    </div>
  );
}

export default function GuestDetail({ guest: g }: { guest: AdminGuestDetail }) {
  const sample = g.email?.endsWith("@sample.invalid");
  const figures: [string, string | number][] = [["Completed stays", g.stays], ["Nights", g.nights], ["Booking value", rupees(g.value)]];
  return (
    <article>
      <header className="px-5 pt-5 pr-14 pb-4">
        <div className="flex items-center gap-3">
          <Initials name={g.name} className="size-12 text-base" />
          <div className="min-w-0">
            <SheetTitle className="text-2xl leading-tight font-normal break-words">{g.name}</SheetTitle>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Tier tier={g.tier} />{g.stays + g.coming >= 2 && <span>Repeat guest</span>}{sample && <span>Sample guest</span>}</div>
          </div>
        </div>
      </header>
      <dl className="mx-5 mb-4 grid grid-cols-3 gap-2 rounded-xl bg-muted p-3">
        {figures.map(([label, value]) => <div key={label} className="flex min-w-0 flex-col-reverse"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-heading text-xl">{value}</dd></div>)}
      </dl>
      <Block title="Contact">
        <dl>
          <Line label="Email">{!g.email ? "Not given" : sample ? g.email : <a className={link} href={`mailto:${g.email}`}>{g.email}</a>}</Line>
          <Line label="Phone">{g.phone ? <a className={link} href={`tel:${g.phone.replace(/[^+\d]/g, "")}`}>{g.phone}</a> : "Not given"}</Line>
          <Line label="Otla account">{g.joined ? `Since ${fullDate(g.joined)}` : "None, booked through you"}</Line>
        </dl>
      </Block>
      <Block title="Loyalty"><Loyalty guest={g} /></Block>
      {g.account && <Block title="One-off discounts"><Discounts guest={g} today={g.today} /></Block>}
      <Block title="Booking value">
        <dl>
          <Line label="Completed stays">{rupees(g.doneValue)}</Line>
          <Line label="Staying or still to come">{rupees(g.value - g.doneValue)}</Line>
          <Line label="Saved with discounts">{rupees(g.saved)}</Line>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">These are booking totals, not money received. Payments aren't switched on yet.</p>
      </Block>
      <Block title={`Booking history (${g.history.length})`}>
        {g.history.length === 0 ? <p className="text-muted-foreground">Nothing booked yet.</p> : (
          <ul className="-mx-2">
            {g.history.map((b) => (
              <li key={b.reference}>
                <Link href={address("/bookings", { booking: b.reference })} prefetch={false} className="flex items-start justify-between gap-3 rounded-lg p-2 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="min-w-0"><span className="block truncate font-medium">{b.stay}</span><span className="block text-xs text-muted-foreground">{dates(b)}{b.kind === "own" && ", booked by you"}</span></span>
                  <span className="shrink-0 text-right tabular-nums">{b.kind !== "hold" && rupees(b.total)}<span className="mt-0.5 block"><State of={b.state} /></span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {g.cancelled > 0 && <p className="mt-2 text-xs text-muted-foreground">{plural(g.cancelled, "cancelled booking")}, not counted in the figures above.</p>}
      </Block>
    </article>
  );
}
